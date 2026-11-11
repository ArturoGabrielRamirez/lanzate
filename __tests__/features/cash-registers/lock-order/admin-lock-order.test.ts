/**
 * Retirar / Aportar efectivo entre turnos — orden de bloqueos (spec §4.0 "La
 * regla de orden", §4.17, §9.1)
 *
 * - Retirar: store KEY SHARE → register NO KEY UPDATE → (relee deletedAt y el
 *   turno abierto, lecturas simples) → insert [store, register] → register.
 *   NO toma la sucursal (hallazgo 6 de la revisión 2): solo baja efectivo.
 * - Aportar: store KEY SHARE → getStoreCashSettingsData (adentro de la
 *   transacción, después de la tienda) → branch KEY SHARE
 *   (lockOpenBranchForStockData) → register NO KEY UPDATE → revalida contra
 *   listOpenableRegistersData (misma función que abrir turno) → insert
 *   [store, branch, register] → register. La sucursal va ANTES de la caja.
 * Ninguna consulta usa FOR UPDATE sobre cash_registers.
 *
 * Con una transacción falsa que anota cada consulta (mismo estilo que
 * `__tests__/features/cash-registers/lock-order/open-shift-lock-order.test.ts`
 * y `__tests__/features/product-expiry/approve-batch-adjustment-lock-order.test.ts`):
 * sin base, `@/lib/prisma` está mockeado, así que nada acá llega a la base de
 * `.env`. `cash-locks.data.ts`, `get-store-cash-settings.data.ts`,
 * `list-openable-registers.data.ts`, `lockOpenBranchForStockData` y
 * `record-register-cash-between-shifts.data.ts` son el código real: reciben
 * `tx` por parámetro, así que corren contra la transacción falsa sin que haga
 * falta mockearlos.
 */

import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const BRANCH_ID = 'branch-1';
const REGISTER_ID = 'register-1';
const OWNER_ID = 'owner-1';

/** Every call the service makes, in order: `model.method`, or `$queryRaw: <sql>` / `$executeRaw: <sql>`. */
let calls: string[] = [];
/** `cashRegisterHasOpenShiftData`'s answer (withdraw path) — mutated per test. */
let hasOpenShift = false;
/** The register row every raw lock query answers with — mutated per test. */
let registerRow = {
  id: REGISTER_ID,
  store_id: STORE_ID,
  branch_id: BRANCH_ID,
  name: 'Caja 1',
  last_closed_cash: new Prisma.Decimal(500),
  deleted_at: null as Date | null,
};

function sqlText(arg: unknown): string {
  const sql = (arg as { sql?: string } | undefined)?.sql ?? String(arg);
  return sql.replace(/\s+/g, ' ').trim();
}

function queryRawAnswer(sql: string): unknown {
  if (sql.includes('FROM stores')) return [{ id: STORE_ID }];
  if (sql.includes('FROM branches')) return [{ deleted_at: null }];
  if (sql.includes('FROM cash_registers')) return [registerRow];
  return [];
}

function modelAnswer(model: string, method: string): unknown {
  const key = `${model}.${method}`;
  if (key === 'storeCashSettings.findUnique') {
    return { mode: 'OPTIONAL', closeTolerance: new Prisma.Decimal(0), blindClose: true, largeExpenseThreshold: null };
  }
  if (key === 'cashShift.findFirst') return hasOpenShift ? { id: 'shift-busy' } : null;
  if (key === 'store.findUnique') return { ownerId: OWNER_ID };
  if (key === 'subscription.findUnique') return { accountType: 'PRO' };
  if (key === 'cashRegister.findMany') {
    return [
      {
        id: REGISTER_ID,
        name: 'Caja 1',
        lastClosedCash: registerRow.last_closed_cash,
        createdAt: new Date('2020-01-01'),
        shifts: hasOpenShift ? [{ id: 'shift-busy' }] : [],
      },
    ];
  }
  if (key === 'cashMovement.create') return { id: 'movement-new' };
  if (key === 'cashRegister.update') return { lastClosedCash: new Prisma.Decimal(100) };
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
// Fire-and-forget side effect (spec §4.13) — not what this test is about.
mock.module('@/features/cash-registers/services/notify-cash-event.service', () => ({
  notifyCashEvent: () => {},
}));

const { withdrawRegisterCashService } = await import('@/features/cash-registers/services/withdraw-register-cash.service');
const { contributeRegisterCashService } = await import('@/features/cash-registers/services/contribute-register-cash.service');

beforeEach(() => {
  calls = [];
  hasOpenShift = false;
  registerRow = {
    id: REGISTER_ID,
    store_id: STORE_ID,
    branch_id: BRANCH_ID,
    name: 'Caja 1',
    last_closed_cash: new Prisma.Decimal(500),
    deleted_at: null,
  };
});

/** Awaits a call and returns its error message, or null. */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

const LOCK_TIMEOUT = "$executeRaw: SET LOCAL lock_timeout = '10s'";
const STORE_LOCK = '$queryRaw: SELECT id FROM stores WHERE id = ? FOR KEY SHARE';
const BRANCH_LOCK = '$queryRaw: SELECT deleted_at FROM branches WHERE id = ? FOR KEY SHARE';
const REGISTER_LOCK =
  '$queryRaw: SELECT id, store_id, branch_id, name, last_closed_cash, deleted_at FROM cash_registers WHERE id = ? FOR NO KEY UPDATE';

describe('retirar efectivo: orden de bloqueos — SIN sucursal (spec §4.17 "No toma la sucursal")', () => {
  it('tienda → caja NO KEY UPDATE → turno abierto (lectura) → insert → caja, sin ninguna consulta de branches', async () => {
    const result = await withdrawRegisterCashService({ registerId: REGISTER_ID, storeId: STORE_ID, amount: 100, reason: 'Retiro de prueba' }, { userId: OWNER_ID });

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, REGISTER_LOCK, 'cashShift.findFirst', 'cashMovement.create', 'cashRegister.update']);
    expect(calls.some((call) => call.includes('FROM branches'))).toBe(false);
    expect(result.movementId).toBe('movement-new');
  });

  it('caja con un turno abierto: rechaza DESPUÉS de tomar el bloqueo de la caja, sin insertar nada', async () => {
    hasOpenShift = true;

    const error = await rejectionOf(withdrawRegisterCashService({ registerId: REGISTER_ID, storeId: STORE_ID, amount: 100, reason: 'Retiro de prueba' }, { userId: OWNER_ID }));

    expect(error).not.toBeNull();
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, REGISTER_LOCK, 'cashShift.findFirst']);
    expect(calls).not.toContain('cashMovement.create');
  });
});

describe('aportar efectivo: orden de bloqueos — la sucursal va ANTES de la caja (spec §4.17 "Sí toma la sucursal")', () => {
  it('tienda → ajustes → sucursal KEY SHARE → caja NO KEY UPDATE → cajas abribles → insert → caja', async () => {
    const result = await contributeRegisterCashService(
      { registerId: REGISTER_ID, storeId: STORE_ID, branchId: BRANCH_ID, amount: 100, reason: 'Aporte de prueba' },
      { userId: OWNER_ID },
    );

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      'storeCashSettings.findUnique',
      BRANCH_LOCK,
      REGISTER_LOCK,
      'store.findUnique',
      'subscription.findUnique',
      'cashRegister.findMany',
      'cashMovement.create',
      'cashRegister.update',
    ]);
    // The branch lock is strictly BEFORE the register lock.
    expect(calls.indexOf(BRANCH_LOCK)).toBeLessThan(calls.indexOf(REGISTER_LOCK));
    expect(result.movementId).toBe('movement-new');
  });

  it('caja con un turno abierto: rechaza después de revalidar contra listOpenableRegistersData, sin insertar nada', async () => {
    hasOpenShift = true;

    const error = await rejectionOf(
      contributeRegisterCashService(
        { registerId: REGISTER_ID, storeId: STORE_ID, branchId: BRANCH_ID, amount: 100, reason: 'Aporte de prueba' },
        { userId: OWNER_ID },
      ),
    );

    expect(error).not.toBeNull();
    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      'storeCashSettings.findUnique',
      BRANCH_LOCK,
      REGISTER_LOCK,
      'store.findUnique',
      'subscription.findUnique',
      'cashRegister.findMany',
    ]);
    expect(calls).not.toContain('cashMovement.create');
  });
});

describe('retirar y aportar: ninguna consulta usa FOR UPDATE sobre cash_registers (spec §4.0, §9.1)', () => {
  it('cada bloqueo es KEY SHARE o NO KEY UPDATE — nunca FOR UPDATE', async () => {
    await withdrawRegisterCashService({ registerId: REGISTER_ID, storeId: STORE_ID, amount: 50, reason: 'x' }, { userId: OWNER_ID });
    await contributeRegisterCashService({ registerId: REGISTER_ID, storeId: STORE_ID, branchId: BRANCH_ID, amount: 50, reason: 'x' }, { userId: OWNER_ID });

    const rawCalls = calls.filter((call) => call.startsWith('$queryRaw') || call.startsWith('$executeRaw'));
    expect(rawCalls.length).toBeGreaterThan(0);
    for (const call of rawCalls) {
      expect(call.includes('FOR UPDATE')).toBe(false);
    }
  });
});
