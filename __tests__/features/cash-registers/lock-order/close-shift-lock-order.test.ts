/**
 * Cerrar / revelar / cerrar sin conteo — orden de bloqueos (spec §4.0 "La
 * regla de orden", §4.5, §9.1)
 *
 * - Revelar: store KEY SHARE → shift NO KEY UPDATE.
 * - Cerrar: store KEY SHARE → register NO KEY UPDATE → shift NO KEY UPDATE →
 *   totales [shift] → (si hay retiro) egreso de cierre [store, register,
 *   shift] → register.
 * - Cerrar sin conteo: igual que cerrar, sin el egreso.
 * Ninguna consulta usa FOR UPDATE sobre cash_registers o cash_shifts.
 *
 * Con una transacción falsa que anota cada consulta (mismo estilo que
 * `__tests__/features/cash-registers/lock-order/open-shift-lock-order.test.ts`
 * y `__tests__/features/product-expiry/approve-batch-adjustment-lock-order.test.ts`):
 * sin base, `@/lib/prisma` está mockeado, así que nada acá llega a la base de
 * `.env`. `getShiftMoneyLinesData` (spec §4.0 "Esperado de efectivo") lee con
 * el `prisma` global, no con `tx` — por diseño: el `NO KEY UPDATE` del turno ya
 * hizo esperar a cualquier escritor en curso (`SHARE`), así que para cuando se
 * llega a leer, nada de ese turno puede cambiar hasta que este cierre termine.
 * Por eso se mockea aparte, para no romper la transacción falsa (que solo sabe
 * responder `$queryRaw`/`$executeRaw`/modelos de `tx`, no la conexión global).
 */

import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const BRANCH_ID = 'branch-1';
const REGISTER_ID = 'register-1';
const SHIFT_ID = 'shift-1';
const OWNER_ID = 'owner-1';

/** Every call the service makes, in order: `model.method`, or `$queryRaw: <sql>` / `$executeRaw: <sql>`. */
let calls: string[] = [];
/** The shift row `lockCashShiftForCloseData` answers with — mutated per test. */
let shiftRow = {
  status: 'OPEN' as 'OPEN' | 'CLOSED',
  openedByUserId: OWNER_ID,
  openingCountedCash: new Prisma.Decimal(1000),
  revealedCountedCash: null as Prisma.Decimal | null,
  expectedRevealedAt: null as Date | null,
};

function sqlText(arg: unknown): string {
  const sql = (arg as { sql?: string } | undefined)?.sql ?? String(arg);
  return sql.replace(/\s+/g, ' ').trim();
}

function queryRawAnswer(sql: string): unknown {
  if (sql.includes('FROM stores')) return [{ id: STORE_ID }];
  if (sql.includes('FROM cash_registers')) {
    return [{ id: REGISTER_ID, store_id: STORE_ID, branch_id: BRANCH_ID, name: 'Caja 1', last_closed_cash: new Prisma.Decimal(0), deleted_at: null }];
  }
  if (sql.includes('FROM cash_shifts')) {
    return [
      {
        id: SHIFT_ID,
        store_id: STORE_ID,
        branch_id: BRANCH_ID,
        register_id: REGISTER_ID,
        status: shiftRow.status,
        opened_by_user_id: shiftRow.openedByUserId,
        opening_counted_cash: shiftRow.openingCountedCash,
        revealed_counted_cash: shiftRow.revealedCountedCash,
        expected_revealed_at: shiftRow.expectedRevealedAt,
      },
    ];
  }
  return [];
}

function modelAnswer(model: string, method: string): unknown {
  const key = `${model}.${method}`;
  if (key === 'storeCashSettings.findUnique') {
    return { mode: 'OPTIONAL', closeTolerance: new Prisma.Decimal(0), blindClose: true, largeExpenseThreshold: null };
  }
  // getCashShiftRegisterIdData (autoCloseCashShiftService): the shift's registerId, read without a lock.
  if (key === 'cashShift.findUnique') return { registerId: REGISTER_ID };
  return null;
}

/** A transaction client that records each call instead of running it. */
const fakeTx = new Proxy(
  {},
  {
    get(_target, model: string) {
      if (model === '$queryRaw') {
        return async (arg: unknown) => {
          const sql = sqlText(arg);
          calls.push(`$queryRaw: ${sql}`);
          return queryRawAnswer(sql);
        };
      }
      if (model === '$executeRaw') {
        return async (arg: unknown) => {
          calls.push(`$executeRaw: ${sqlText(arg)}`);
          return 1;
        };
      }
      return new Proxy(
        {},
        {
          get(_inner, method: string) {
            return async () => {
              calls.push(`${model}.${method}`);
              return modelAnswer(model, method);
            };
          },
        },
      );
    },
  },
);

mock.module('@/lib/prisma', () => ({
  prisma: { $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakeTx) },
}));
// Reads with the global connection, outside the tx's lock sequence (see file header) — not what this test is about.
mock.module('@/features/cash-registers/data/get-shift-money-lines.data', () => ({
  getShiftMoneyLinesData: async (_shiftId: string, openingCountedCash: number) => ({
    openingCountedCash,
    cashCollected: 500,
    cashRefundedFromDrawer: 0,
    movementsIncome: 0,
    movementsExpense: 0,
    otherMethodLines: [],
  }),
}));
// Fire-and-forget side effect (spec §4.13) — not what this test is about.
mock.module('@/features/cash-registers/services/notify-cash-event.service', () => ({
  notifyCashEvent: () => {},
}));

const { closeCashShiftService } = await import('@/features/cash-registers/services/close-cash-shift.service');
const { revealCashShiftCloseService } = await import('@/features/cash-registers/services/reveal-cash-shift-close.service');
const { autoCloseCashShiftService } = await import('@/features/cash-registers/services/auto-close-cash-shift.service');

beforeEach(() => {
  calls = [];
  shiftRow = { status: 'OPEN', openedByUserId: OWNER_ID, openingCountedCash: new Prisma.Decimal(1000), revealedCountedCash: null, expectedRevealedAt: null };
});

const LOCK_TIMEOUT = "$executeRaw: SET LOCAL lock_timeout = '10s'";
const STORE_LOCK = '$queryRaw: SELECT id FROM stores WHERE id = ? FOR KEY SHARE';
const REGISTER_LOCK =
  '$queryRaw: SELECT id, store_id, branch_id, name, last_closed_cash, deleted_at FROM cash_registers WHERE id = ? FOR NO KEY UPDATE';
const SHIFT_FOR_CLOSE_LOCK =
  '$queryRaw: SELECT id, store_id, branch_id, register_id, status, opened_by_user_id, opening_counted_cash, revealed_counted_cash, expected_revealed_at FROM cash_shifts WHERE id = ? FOR NO KEY UPDATE';

const OWNER_ACTOR = { userId: OWNER_ID, isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true };

describe('revelar: orden de bloqueos', () => {
  it('ya revelado antes (expectedRevealedAt no null): tienda → turno NO KEY UPDATE, sin volver a escribir (no pisa el primer conteo)', async () => {
    shiftRow = { ...shiftRow, openedByUserId: OWNER_ID, revealedCountedCash: new Prisma.Decimal(1050), expectedRevealedAt: new Date('2026-11-11T09:00:00Z') };

    const result = await revealCashShiftCloseService({ storeId: STORE_ID, shiftId: SHIFT_ID, countedCash: 1100 }, OWNER_ACTOR);

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, SHIFT_FOR_CLOSE_LOCK]);
    expect(result.expectedCash).toBe(1500);
    expect(result.difference).toBe(-450); // 1050 (first count, kept) − 1500, NOT 1100 − 1500
  });

  it('con expectedRevealedAt null (primera vez), guarda el primer conteo (cashShift.update) DESPUÉS de bloquear el turno', async () => {
    const result = await revealCashShiftCloseService({ storeId: STORE_ID, shiftId: SHIFT_ID, countedCash: 1100 }, OWNER_ACTOR);

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, SHIFT_FOR_CLOSE_LOCK, 'cashShift.update']);
    expect(result.difference).toBe(-400); // 1100 − 1500
  });
});

describe('cerrar: orden de bloqueos', () => {
  it('tienda → caja NO KEY UPDATE → turno NO KEY UPDATE → ajustes → totales → cierre → caja, sin retiro (withdrawal = 0)', async () => {
    const result = await closeCashShiftService(
      { shiftId: SHIFT_ID, storeId: STORE_ID, registerId: REGISTER_ID, countedCash: 1500, withdrawal: 0 },
      OWNER_ACTOR,
    );

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      REGISTER_LOCK,
      SHIFT_FOR_CLOSE_LOCK,
      'storeCashSettings.findUnique',
      'cashShiftMethodTotal.createMany',
      'cashShift.update',
      'cashRegister.update',
    ]);
    expect(result.closingExpectedCash).toBe(1500);
  });

  it('con retiro (withdrawal > 0): el egreso de cierre [store, register, shift] se inserta DESPUÉS del turno NO KEY UPDATE y ANTES de actualizar la caja', async () => {
    await closeCashShiftService({ shiftId: SHIFT_ID, storeId: STORE_ID, registerId: REGISTER_ID, countedCash: 1500, withdrawal: 500 }, OWNER_ACTOR);

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      REGISTER_LOCK,
      SHIFT_FOR_CLOSE_LOCK,
      'storeCashSettings.findUnique',
      'cashShiftMethodTotal.createMany',
      'cashShift.update',
      'cashMovement.create',
      'cashRegister.update',
    ]);
    // The withdrawal movement insert is strictly between the shift's own lock/update and the register's final update.
    const shiftLockIndex = calls.indexOf(SHIFT_FOR_CLOSE_LOCK);
    const withdrawalIndex = calls.indexOf('cashMovement.create');
    const registerUpdateIndex = calls.indexOf('cashRegister.update');
    expect(withdrawalIndex).toBeGreaterThan(shiftLockIndex);
    expect(registerUpdateIndex).toBeGreaterThan(withdrawalIndex);
  });

  it('ninguna consulta usa FOR UPDATE sobre cash_registers ni cash_shifts', async () => {
    await closeCashShiftService({ shiftId: SHIFT_ID, storeId: STORE_ID, registerId: REGISTER_ID, countedCash: 1500, withdrawal: 300 }, OWNER_ACTOR);

    const rawCalls = calls.filter((call) => call.startsWith('$queryRaw') || call.startsWith('$executeRaw'));
    expect(rawCalls.length).toBeGreaterThan(0);
    for (const call of rawCalls) {
      expect(call.includes('FOR UPDATE')).toBe(false);
    }
  });
});

describe('cerrar sin conteo (autoCloseCashShiftService): orden de bloqueos', () => {
  it('caja NO KEY UPDATE → turno NO KEY UPDATE → totales → cierre → caja, sin egreso ni actor', async () => {
    const result = await autoCloseCashShiftService(fakeTx as never, SHIFT_ID, 'AUTO_EMPLOYEE_DEACTIVATED' as never);

    // getCashShiftRegisterIdData reads the shift's registerId first (cashShift.findUnique),
    // without a lock — immutable once the shift is created (spec §4.5).
    expect(calls).toEqual([
      'cashShift.findUnique',
      REGISTER_LOCK,
      SHIFT_FOR_CLOSE_LOCK,
      'cashShiftMethodTotal.createMany',
      'cashShift.update',
      'cashRegister.update',
    ]);
    expect(result?.closingExpectedCash).toBe(1500);
    expect(calls).not.toContain('cashMovement.create');
  });

  it('turno ya CLOSED (releído bajo el lock): no hace nada, sin tocar totales ni la caja', async () => {
    shiftRow = { ...shiftRow, status: 'CLOSED' };

    const result = await autoCloseCashShiftService(fakeTx as never, SHIFT_ID, 'AUTO_STORE_CLOSED' as never);

    expect(result).toBeNull();
    expect(calls).toEqual(['cashShift.findUnique', REGISTER_LOCK, SHIFT_FOR_CLOSE_LOCK]);
  });
});
