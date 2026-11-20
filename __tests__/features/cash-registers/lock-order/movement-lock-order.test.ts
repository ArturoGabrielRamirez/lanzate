/**
 * Movimientos: registrar y anular — orden de bloqueos (spec §4.0 "La regla de
 * orden", §4.7, §9.1)
 *
 * - Registrar: store KEY SHARE → shift SHARE → insert [store, register, shift].
 * - Anular: store KEY SHARE → shift SHARE → movement NO KEY UPDATE.
 *
 * Este archivo es el que verifica el orden de "Anular" que se corrigió en la
 * vuelta 2 de revisión de la etapa 4 (`reviews/stage-4-code-review-1.md`,
 * hallazgo 1): antes bloqueaba el movimiento ANTES que el turno (al revés de
 * `spec.md` §4.0), porque el servicio no tenía el `shiftId` a mano sin
 * bloquear primero el movimiento. La corrección agregó `shiftId` a
 * `VoidCashMovementInput` (ya lo lee la acción sin bloqueo, vía
 * `getCashMovementLockTargetsData`), así que el servicio bloquea el turno
 * primero y el movimiento después.
 *
 * Con una transacción falsa que anota cada consulta (mismo estilo que
 * `open-shift-lock-order.test.ts`): sin base, `@/lib/prisma` está mockeado,
 * así que nada acá llega a la base de `.env`.
 */

import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const BRANCH_ID = 'branch-1';
const REGISTER_ID = 'register-1';
const SHIFT_ID = 'shift-1';
const MOVEMENT_ID = 'movement-1';
const CASHIER_ID = 'cashier-1';

/** Every call the service makes, in order: `model.method`, or `$queryRaw: <sql>` / `$executeRaw: <sql>`. */
let calls: string[] = [];
/** The argument of the last Prisma model call, by `model.method`. */
let callArgs: Record<string, unknown> = {};
/** What `notifyCashEvent` was asked to announce (after the commit). */
let notified: Array<Record<string, unknown>> = [];
/** The type of the movement the update answers with (a voided income lowers the expected, an expense raises it). */
let voidedType: 'EXPENSE' | 'INCOME' = 'EXPENSE';
let shiftRow = { status: 'OPEN' as 'OPEN' | 'CLOSED', openedByUserId: CASHIER_ID };
/** The movement row `lockCashMovementData` answers with — mutated per test. */
let movementRow = {
  storeId: STORE_ID,
  shiftId: SHIFT_ID as string | null,
  category: 'STORE_EXPENSE',
  voidedAt: null as Date | null,
};

function sqlText(arg: unknown): string {
  const sql = (arg as { sql?: string } | undefined)?.sql ?? String(arg);
  return sql.replace(/\s+/g, ' ').trim();
}

function queryRawAnswer(sql: string): unknown {
  if (sql.includes('FROM stores')) return [{ id: STORE_ID }];
  if (sql.includes('FROM cash_shifts')) {
    return [{ id: SHIFT_ID, store_id: STORE_ID, branch_id: BRANCH_ID, register_id: REGISTER_ID, status: shiftRow.status, opened_by_user_id: shiftRow.openedByUserId }];
  }
  if (sql.includes('FROM cash_movements')) {
    return [{ id: MOVEMENT_ID, store_id: movementRow.storeId, shift_id: movementRow.shiftId, category: movementRow.category, voided_at: movementRow.voidedAt }];
  }
  return [];
}

function modelAnswer(model: string, method: string): unknown {
  const key = `${model}.${method}`;
  // getCashShiftExpectedRevealedAtData (createCashMovementService): read under the shift's own SHARE lock.
  if (key === 'cashShift.findUnique') return { expectedRevealedAt: null };
  if (key === 'cashMovement.create') {
    return { id: 'movement-new', type: 'EXPENSE', category: 'STORE_EXPENSE', amount: new Prisma.Decimal(100), reason: 'Gasto', createdAt: new Date(), createdByUserId: CASHIER_ID, voidedAt: null };
  }
  if (key === 'cashMovement.update') {
    return { id: MOVEMENT_ID, type: voidedType, category: movementRow.category, amount: new Prisma.Decimal(100), reason: 'Gasto', createdAt: new Date(), createdByUserId: CASHIER_ID, voidedAt: new Date() };
  }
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
            return async (args: unknown) => {
              calls.push(`${model}.${method}`);
              callArgs[`${model}.${method}`] = args;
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
  notifyCashEvent: (event: Record<string, unknown>) => {
    notified.push(event);
  },
}));

const { createCashMovementService } = await import('@/features/cash-registers/services/create-cash-movement.service');
const { voidCashMovementService } = await import('@/features/cash-registers/services/void-cash-movement.service');

beforeEach(() => {
  calls = [];
  callArgs = {};
  notified = [];
  voidedType = 'EXPENSE';
  shiftRow = { status: 'OPEN', openedByUserId: CASHIER_ID };
  movementRow = { storeId: STORE_ID, shiftId: SHIFT_ID, category: 'STORE_EXPENSE', voidedAt: null };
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
const SHIFT_SHARE_LOCK =
  '$queryRaw: SELECT id, store_id, branch_id, register_id, status, opened_by_user_id FROM cash_shifts WHERE id = ? FOR SHARE';
const MOVEMENT_LOCK = '$queryRaw: SELECT id, store_id, shift_id, category, voided_at, supplier_payment_id FROM cash_movements WHERE id = ? FOR NO KEY UPDATE';

const CASHIER_ACTOR = { userId: CASHIER_ID, isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: false };
const OTHER_CASHIER_ACTOR = { ...CASHIER_ACTOR, userId: 'cashier-2' };
const SUPERVISOR_ACTOR = { userId: 'supervisor-1', isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: true };
const OWNER_ACTOR = { userId: 'owner-1', isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true };

type AdjustmentRow = { kind: string; method: string; amount: { toNumber(): number }; reason: string | null; cashMovementId: string | null };
const adjustmentRows = () => (callArgs['cashShiftAdjustment.createMany'] as { data: AdjustmentRow[] }).data;

describe('registrar movimiento: orden de bloqueos', () => {
  it('tienda → turno SHARE → (lee recordedAfterReveal bajo ese lock) → insert, en ese orden exacto', async () => {
    const result = await createCashMovementService(
      { shiftId: SHIFT_ID, storeId: STORE_ID, type: 'EXPENSE' as never, category: 'STORE_EXPENSE' as never, amount: 100, reason: 'Gasto' },
      CASHIER_ACTOR,
    );

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, SHIFT_SHARE_LOCK, 'cashShift.findUnique', 'cashMovement.create']);
    expect(result.id).toBe('movement-new');
  });

  it('ninguna consulta usa FOR UPDATE sobre cash_shifts', async () => {
    await createCashMovementService(
      { shiftId: SHIFT_ID, storeId: STORE_ID, type: 'EXPENSE' as never, category: 'STORE_EXPENSE' as never, amount: 100, reason: 'Gasto' },
      CASHIER_ACTOR,
    );

    const rawCalls = calls.filter((call) => call.startsWith('$queryRaw') || call.startsWith('$executeRaw'));
    for (const call of rawCalls) {
      expect(call.includes('FOR UPDATE')).toBe(false);
    }
  });
});

describe('anular movimiento: orden de bloqueos — el hallazgo bloqueante corregido en la vuelta 2', () => {
  it('tienda → turno SHARE → movimiento NO KEY UPDATE, EN ESE ORDEN (no al revés)', async () => {
    const result = await voidCashMovementService({ movementId: MOVEMENT_ID, storeId: STORE_ID, shiftId: SHIFT_ID, reason: 'Error de carga' }, CASHIER_ACTOR);

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, SHIFT_SHARE_LOCK, MOVEMENT_LOCK, 'cashMovement.update']);
    // The decisive assertion: the shift lock comes BEFORE the movement lock.
    expect(calls.indexOf(SHIFT_SHARE_LOCK)).toBeLessThan(calls.indexOf(MOVEMENT_LOCK));
    expect(result.voidedAt).not.toBeNull();
  });

  it('el turno se bloquea con el shiftId que ya trae el input (de la acción, sin bloqueo previo) — no bloquea primero el movimiento para "averiguarlo"', async () => {
    await voidCashMovementService({ movementId: MOVEMENT_ID, storeId: STORE_ID, shiftId: SHIFT_ID, reason: 'Error de carga' }, CASHIER_ACTOR);

    // The shift lock's SQL carries no movement-derived information — it only
    // ever needs input.shiftId, confirming the order doesn't secretly depend
    // on having read the movement first.
    expect(calls.filter((call) => call === MOVEMENT_LOCK)).toHaveLength(1);
    expect(calls.indexOf(MOVEMENT_LOCK)).toBe(calls.length - 2);
  });

  it('shiftId null (movimiento entre turnos, etapa 5): no bloquea ningún turno, va directo al movimiento', async () => {
    movementRow = { storeId: STORE_ID, shiftId: null, category: 'OWNER_WITHDRAWAL', voidedAt: null };

    const error = await rejectionOf(voidCashMovementService({ movementId: MOVEMENT_ID, storeId: STORE_ID, shiftId: null, reason: 'Error' }, CASHIER_ACTOR));

    // Not voidable either way (no shift) — but the point here is the lock order up to that rejection.
    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_NOT_VOIDABLE);
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, MOVEMENT_LOCK]);
    expect(calls).not.toContain(SHIFT_SHARE_LOCK);
  });

  it('turno cerrado, el cajero del turno: FORBIDDEN (4.7: un turno cerrado es del supervisor), sin escribir nada', async () => {
    shiftRow = { status: 'CLOSED', openedByUserId: CASHIER_ID };

    const error = await rejectionOf(voidCashMovementService({ movementId: MOVEMENT_ID, storeId: STORE_ID, shiftId: SHIFT_ID, reason: 'Error' }, CASHIER_ACTOR));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, SHIFT_SHARE_LOCK, MOVEMENT_LOCK]);
    expect(notified).toEqual([]);
  });

  it('turno cerrado, supervisor (egreso): tienda → turno SHARE → movimiento NO KEY UPDATE → update → ajuste MOVEMENT_VOIDED +monto en efectivo; avisos después', async () => {
    shiftRow = { status: 'CLOSED', openedByUserId: CASHIER_ID };

    const result = await voidCashMovementService({ movementId: MOVEMENT_ID, storeId: STORE_ID, shiftId: SHIFT_ID, reason: 'Gasto mal cargado' }, SUPERVISOR_ACTOR);

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, SHIFT_SHARE_LOCK, MOVEMENT_LOCK, 'cashMovement.update', 'cashShiftAdjustment.createMany']);
    expect(result.voidedAt).not.toBeNull();
    const rows = adjustmentRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: 'MOVEMENT_VOIDED', method: 'CASH', reason: 'Gasto mal cargado', cashMovementId: MOVEMENT_ID });
    // Voiding an expense puts the money back: the expected goes up
    expect(rows[0].amount.toNumber()).toBe(100);
    expect(notified.map((event) => event.kind)).toEqual(['MOVEMENT_VOIDED', 'LATE_ADJUSTMENT']);
    expect(notified[1]).toMatchObject({ storeId: STORE_ID, shiftId: SHIFT_ID, adjustmentKind: 'MOVEMENT_VOIDED', orderId: null, actorUserId: 'supervisor-1' });
  });

  it('turno cerrado, supervisor (ingreso): el ajuste lleva el signo contrario, −monto', async () => {
    shiftRow = { status: 'CLOSED', openedByUserId: CASHIER_ID };
    voidedType = 'INCOME';

    await voidCashMovementService({ movementId: MOVEMENT_ID, storeId: STORE_ID, shiftId: SHIFT_ID, reason: 'Ingreso duplicado' }, SUPERVISOR_ACTOR);

    expect(adjustmentRows()[0].amount.toNumber()).toBe(-100);
  });

  it('turno cerrado, el dueño (supervisor en su contexto): también puede', async () => {
    shiftRow = { status: 'CLOSED', openedByUserId: CASHIER_ID };

    const error = await rejectionOf(voidCashMovementService({ movementId: MOVEMENT_ID, storeId: STORE_ID, shiftId: SHIFT_ID, reason: 'Error' }, OWNER_ACTOR));

    expect(error).toBeNull();
    expect(calls).toContain('cashShiftAdjustment.createMany');
  });

  it('turno cerrado, un retiro de cierre: nunca se anula (se corrige con una corrección de conteo), ni el supervisor', async () => {
    shiftRow = { status: 'CLOSED', openedByUserId: CASHIER_ID };
    movementRow = { ...movementRow, category: 'CLOSING_WITHDRAWAL' };

    const error = await rejectionOf(voidCashMovementService({ movementId: MOVEMENT_ID, storeId: STORE_ID, shiftId: SHIFT_ID, reason: 'Error' }, SUPERVISOR_ACTOR));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_NOT_VOIDABLE);
    expect(calls).not.toContain('cashMovement.update');
    expect(calls).not.toContain('cashShiftAdjustment.createMany');
  });

  it('turno abierto: el cajero ajeno es FORBIDDEN; el supervisor sí, sin ajuste ni aviso de ajuste tardío', async () => {
    const forbidden = await rejectionOf(voidCashMovementService({ movementId: MOVEMENT_ID, storeId: STORE_ID, shiftId: SHIFT_ID, reason: 'Error' }, OTHER_CASHIER_ACTOR));
    expect(forbidden).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect(calls).not.toContain('cashMovement.update');

    calls = [];
    await voidCashMovementService({ movementId: MOVEMENT_ID, storeId: STORE_ID, shiftId: SHIFT_ID, reason: 'Error' }, SUPERVISOR_ACTOR);

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, SHIFT_SHARE_LOCK, MOVEMENT_LOCK, 'cashMovement.update']);
    expect(notified.map((event) => event.kind)).toEqual(['MOVEMENT_VOIDED']);
  });

  it('ninguna consulta usa FOR UPDATE sobre cajas, turnos o movimientos (turno cerrado, supervisor)', async () => {
    shiftRow = { status: 'CLOSED', openedByUserId: CASHIER_ID };

    await voidCashMovementService({ movementId: MOVEMENT_ID, storeId: STORE_ID, shiftId: SHIFT_ID, reason: 'Error' }, SUPERVISOR_ACTOR);

    for (const call of calls.filter((entry) => entry.startsWith('$queryRaw'))) expect(call).not.toContain('FOR UPDATE');
  });

  it('ya anulado: rechaza antes de llegar al chequeo del turno', async () => {
    movementRow = { ...movementRow, voidedAt: new Date('2026-11-10T00:00:00Z') };

    const error = await rejectionOf(voidCashMovementService({ movementId: MOVEMENT_ID, storeId: STORE_ID, shiftId: SHIFT_ID, reason: 'Error' }, CASHIER_ACTOR));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_ALREADY_VOIDED);
  });
});

describe('anular movimiento: permiso (etapa 10, hallazgo 1 de reviews/stage-10-code-review-1.md, §7)', () => {
  const VOID_INPUT = { movementId: MOVEMENT_ID, storeId: STORE_ID, shiftId: SHIFT_ID, reason: 'Error' };
  const CASHIER_NO_PERMISSION = { ...CASHIER_ACTOR, canRecordMovements: false };
  const SUPERVISOR_NO_PERMISSION = { ...SUPERVISOR_ACTOR, canRecordMovements: false };

  it('turno abierto, el cajero del turno sin "Registrar movimientos": FORBIDDEN y no escribe (ni update ni aviso)', async () => {
    const error = await rejectionOf(voidCashMovementService(VOID_INPUT, CASHIER_NO_PERMISSION));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, SHIFT_SHARE_LOCK, MOVEMENT_LOCK]);
    expect(notified).toEqual([]);
  });

  it('turno abierto, el cajero del turno con el permiso: anula', async () => {
    const error = await rejectionOf(voidCashMovementService(VOID_INPUT, CASHIER_ACTOR));

    expect(error).toBeNull();
    expect(calls).toContain('cashMovement.update');
  });

  it('turno abierto, el dueño y un supervisor sin "Registrar movimientos": anulan, sin ajuste', async () => {
    for (const actor of [{ ...OWNER_ACTOR, canRecordMovements: false }, SUPERVISOR_NO_PERMISSION]) {
      calls = [];
      const error = await rejectionOf(voidCashMovementService(VOID_INPUT, actor));
      expect(error).toBeNull();
      expect(calls).toContain('cashMovement.update');
      expect(calls).not.toContain('cashShiftAdjustment.createMany');
    }
  });

  it('turno abierto, otro cajero con el permiso que no supervisa: FORBIDDEN', async () => {
    const error = await rejectionOf(voidCashMovementService(VOID_INPUT, OTHER_CASHIER_ACTOR));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect(calls).not.toContain('cashMovement.update');
  });

  it('turno cerrado, un supervisor sin "Registrar movimientos": anula y escribe el ajuste MOVEMENT_VOIDED', async () => {
    shiftRow = { status: 'CLOSED', openedByUserId: CASHIER_ID };

    const error = await rejectionOf(voidCashMovementService(VOID_INPUT, SUPERVISOR_NO_PERMISSION));

    expect(error).toBeNull();
    expect(adjustmentRows()[0]).toMatchObject({ kind: 'MOVEMENT_VOIDED', method: 'CASH' });
  });

  it('turno cerrado, el cajero del turno con el permiso: FORBIDDEN', async () => {
    shiftRow = { status: 'CLOSED', openedByUserId: CASHIER_ID };

    const error = await rejectionOf(voidCashMovementService(VOID_INPUT, CASHIER_ACTOR));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect(calls).not.toContain('cashMovement.update');
  });
});
