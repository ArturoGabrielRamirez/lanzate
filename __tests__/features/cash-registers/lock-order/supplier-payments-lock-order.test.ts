/**
 * Pagos a proveedor — orden de bloqueos (spec §4.0 "La regla de orden", §4.8, §9.1)
 *
 * Con una transacción falsa que anota cada consulta (mismo estilo que
 * `movement-lock-order.test.ts`): sin base, `@/lib/prisma` está mockeado, así
 * que nada acá llega a una base real. Los servicios son los reales.
 *
 * - Asignar sin aporte: tienda → (lee el modo) → sucursal → caja SHARE → insert.
 * - Asignar con aporte y turno: tienda → (lee el modo) → sucursal → caja NO KEY
 *   UPDATE → (lectura del turno OPEN) → turno SHARE → ingreso → pendiente.
 * - Asignar con aporte y caja libre: tienda → (lee el modo) → sucursal → caja
 *   NO KEY UPDATE → ingreso sin turno + `lastClosedCash` → pendiente.
 * - Corregir y cancelar: tienda → pendiente NO KEY UPDATE.
 * - Pagar: tienda → (lectura del turno OPEN de la caja) → turno SHARE →
 *   pendiente NO KEY UPDATE → egreso → update del pendiente.
 * - Anular el egreso vinculado: tienda → turno SHARE → movimiento NO KEY UPDATE →
 *   pendiente NO KEY UPDATE → (lectura de `deletedAt` de la caja) → anular →
 *   reabrir → desvincular. Con la caja archivada rechaza ANTES de escribir.
 *
 * Invariantes de todos los caminos: el modo se lee DESPUÉS de bloquear la
 * tienda; los bloqueos nunca bajan de nivel (tienda < sucursal < caja < turno <
 * movimiento < pendiente); ninguna consulta usa `FOR UPDATE`. La ÚNICA
 * excepción documentada es `unlinkCashMovementSupplierPaymentData`
 * (`cash-movement.data.ts`): un `update` de `supplier_payment_id` (columna con
 * índice único) hace que Postgres tome `FOR UPDATE` sobre esa fila de
 * `cash_movements` — la misma que el servicio ya tiene en `NO KEY UPDATE` y a
 * la que ninguna clave foránea apunta, así que no choca con nadie.
 */

import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const BRANCH_ID = 'branch-1';
const REGISTER_ID = 'register-1';
const SHIFT_ID = 'shift-1';
const PAYMENT_ID = 'payment-1';
const MOVEMENT_ID = 'movement-1';
const OWNER_ID = 'owner-1';
const CASHIER_ID = 'cashier-1';

/** Every call the service makes, in order: `model.method`, or `$queryRaw: <sql>` / `$executeRaw: <sql>`. */
let calls: string[] = [];
/** The argument of the last Prisma model call, by `model.method`. */
let callArgs: Record<string, unknown> = {};
let notified: Array<Record<string, unknown>> = [];

// What the fake database holds, per test
let registerStatus: 'FREE' | 'IN_USE' = 'FREE';
let shiftRows: Array<{ id: string; status: 'OPEN' | 'CLOSED' | 'CONFLICT' }> = [];
let shiftStatus: 'OPEN' | 'CLOSED' = 'OPEN';
let paymentStatus: 'PENDING' | 'PAID' | 'CANCELLED' = 'PENDING';
let registerDeletedAt: Date | null = null;
let movementSupplierPaymentId: string | null = PAYMENT_ID;

function sqlText(arg: unknown): string {
  const sql = (arg as { sql?: string } | undefined)?.sql ?? String(arg);
  return sql.replace(/\s+/g, ' ').trim();
}

function queryRawAnswer(sql: string): unknown {
  if (sql.includes('FROM stores')) return [{ id: STORE_ID }];
  if (sql.includes('FROM branches')) return [{ deleted_at: null }];
  if (sql.includes('FROM cash_registers')) {
    return [{ id: REGISTER_ID, store_id: STORE_ID, branch_id: BRANCH_ID, name: 'Caja 1', last_closed_cash: new Prisma.Decimal(0), deleted_at: null }];
  }
  if (sql.includes('FROM cash_shifts')) {
    return [{ id: SHIFT_ID, store_id: STORE_ID, branch_id: BRANCH_ID, register_id: REGISTER_ID, status: shiftStatus, opened_by_user_id: CASHIER_ID }];
  }
  if (sql.includes('FROM cash_supplier_payments')) {
    return [
      {
        id: PAYMENT_ID,
        store_id: STORE_ID,
        register_id: REGISTER_ID,
        status: paymentStatus,
        assigned_amount: new Prisma.Decimal(90000),
        supplier_name: 'Arcor',
      },
    ];
  }
  if (sql.includes('FROM cash_movements')) {
    return [
      {
        id: MOVEMENT_ID,
        store_id: STORE_ID,
        shift_id: SHIFT_ID,
        category: 'SUPPLIER_PAYMENT',
        voided_at: null,
        supplier_payment_id: movementSupplierPaymentId,
      },
    ];
  }
  return [];
}

function modelAnswer(model: string, method: string, args: unknown): unknown {
  const key = `${model}.${method}`;
  if (key === 'storeCashSettings.findUnique') {
    return { mode: 'OPTIONAL', closeTolerance: new Prisma.Decimal(0), blindClose: true, largeExpenseThreshold: null };
  }
  if (key === 'store.findUnique') return { ownerId: OWNER_ID };
  if (key === 'cashRegister.findMany') {
    return [
      {
        id: REGISTER_ID,
        name: 'Caja 1',
        lastClosedCash: new Prisma.Decimal(0),
        createdAt: new Date('2026-11-01T00:00:00Z'),
        shifts: registerStatus === 'IN_USE' ? [{ id: SHIFT_ID }] : [],
      },
    ];
  }
  if (key === 'cashRegister.findUnique') return { deletedAt: registerDeletedAt };
  if (key === 'cashRegister.update') return { lastClosedCash: new Prisma.Decimal(90000) };
  if (key === 'cashShift.findFirst') {
    // A service that asks for anything but status = 'OPEN' would get the unclosed CONFLICT shift
    const wanted = (args as { where?: { status?: unknown } } | undefined)?.where?.status;
    const found = shiftRows.find((row) => typeof wanted !== 'string' || row.status === wanted);
    return found ? { id: found.id } : null;
  }
  if (key === 'cashShift.findUnique') return { expectedRevealedAt: null };
  if (key === 'cashMovement.create') {
    return { id: 'movement-new', type: 'EXPENSE', category: 'SUPPLIER_PAYMENT', amount: new Prisma.Decimal(90000), reason: 'x', createdAt: new Date(), createdByUserId: CASHIER_ID, voidedAt: null };
  }
  if (key === 'cashMovement.update') {
    return { id: MOVEMENT_ID, type: 'EXPENSE', category: 'SUPPLIER_PAYMENT', amount: new Prisma.Decimal(90000), reason: 'x', createdAt: new Date(), createdByUserId: CASHIER_ID, voidedAt: new Date() };
  }
  if (key === 'cashSupplierPayment.create') return { id: 'payment-new' };
  if (key === 'cashSupplierPayment.update') return { id: PAYMENT_ID };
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
              return modelAnswer(model, method, args);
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

const { assignSupplierPaymentService } = await import('@/features/cash-registers/services/assign-supplier-payment.service');
const { updateSupplierPaymentService } = await import('@/features/cash-registers/services/update-supplier-payment.service');
const { cancelSupplierPaymentService } = await import('@/features/cash-registers/services/cancel-supplier-payment.service');
const { paySupplierPaymentService } = await import('@/features/cash-registers/services/pay-supplier-payment.service');
const { voidCashMovementService } = await import('@/features/cash-registers/services/void-cash-movement.service');

beforeEach(() => {
  calls = [];
  callArgs = {};
  notified = [];
  registerStatus = 'FREE';
  shiftRows = [];
  shiftStatus = 'OPEN';
  paymentStatus = 'PENDING';
  registerDeletedAt = null;
  movementSupplierPaymentId = PAYMENT_ID;
});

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
const SETTINGS_READ = 'storeCashSettings.findUnique';
const BRANCH_LOCK = '$queryRaw: SELECT deleted_at FROM branches WHERE id = ? FOR KEY SHARE';
const REGISTER_SHARE = '$queryRaw: SELECT id, store_id, branch_id, name, last_closed_cash, deleted_at FROM cash_registers WHERE id = ? FOR SHARE';
const REGISTER_NKU = '$queryRaw: SELECT id, store_id, branch_id, name, last_closed_cash, deleted_at FROM cash_registers WHERE id = ? FOR NO KEY UPDATE';
const SHIFT_SHARE = '$queryRaw: SELECT id, store_id, branch_id, register_id, status, opened_by_user_id FROM cash_shifts WHERE id = ? FOR SHARE';
const MOVEMENT_NKU = '$queryRaw: SELECT id, store_id, shift_id, category, voided_at, supplier_payment_id FROM cash_movements WHERE id = ? FOR NO KEY UPDATE';
const PAYMENT_NKU =
  '$queryRaw: SELECT id, store_id, register_id, status, assigned_amount, supplier_name FROM cash_supplier_payments WHERE id = ? FOR NO KEY UPDATE';
// The three reads `listOpenableRegistersData` makes (store, subscription, registers)
const OPENABLE_READS = ['store.findUnique', 'subscription.findUnique', 'cashRegister.findMany'];

const ADMIN = { userId: OWNER_ID };
const OWNER_ACTOR = { userId: OWNER_ID, isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true };
const CASHIER_ACTOR = { userId: CASHIER_ID, isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: false };

const assignInput = (contributeNow: boolean) => ({
  storeId: STORE_ID,
  registerId: REGISTER_ID,
  branchId: BRANCH_ID,
  supplierName: 'Arcor',
  assignedAmount: 90000,
  note: null,
  contributeNow,
});
const payInput = { storeId: STORE_ID, supplierPaymentId: PAYMENT_ID, registerId: REGISTER_ID, paidAmount: 90000, reason: null };
const voidInput = { movementId: MOVEMENT_ID, storeId: STORE_ID, shiftId: SHIFT_ID, reason: 'Se pagó mal' };

/** The lock level of a call (the order of the spec's §4.0), or null when it is not a lock. */
function lockLevel(call: string): number | null {
  if (call === STORE_LOCK) return 0;
  if (call === BRANCH_LOCK) return 2;
  if (call === REGISTER_SHARE || call === REGISTER_NKU) return 3;
  if (call === SHIFT_SHARE) return 4;
  if (call === MOVEMENT_NKU) return 5;
  if (call === PAYMENT_NKU) return 6;
  return null;
}

/** Every path runs these two: the locks never go down a level, and none is `FOR UPDATE`. */
function expectOrderedLocksWithoutForUpdate() {
  const levels = calls.map(lockLevel).filter((level): level is number => level !== null);
  expect(levels).toEqual([...levels].sort((a, b) => a - b));
  expect(calls[0]).toBe(LOCK_TIMEOUT);
  expect(calls[1]).toBe(STORE_LOCK);
  for (const call of calls.filter((entry) => entry.startsWith('$queryRaw') || entry.startsWith('$executeRaw'))) {
    expect(call.includes('FOR UPDATE')).toBe(false);
  }
}

describe('asignar un pago a proveedor: el modo se lee después de la tienda', () => {
  it('sin aporte: tienda → modo → sucursal → caja SHARE → pendiente, en ese orden exacto', async () => {
    await assignSupplierPaymentService(assignInput(false), ADMIN);

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      SETTINGS_READ,
      BRANCH_LOCK,
      REGISTER_SHARE,
      ...OPENABLE_READS,
      'cashSupplierPayment.create',
    ]);
    expect(calls.indexOf(SETTINGS_READ)).toBeGreaterThan(calls.indexOf(STORE_LOCK));
    expectOrderedLocksWithoutForUpdate();
    expect(notified.map((event) => event.kind)).toEqual(['SUPPLIER_PAYMENT_ASSIGNED']);
  });

  it('con aporte y turno abierto: caja NO KEY UPDATE → lectura del turno OPEN → turno SHARE → ingreso → pendiente', async () => {
    registerStatus = 'IN_USE';
    shiftRows = [{ id: SHIFT_ID, status: 'OPEN' }];

    await assignSupplierPaymentService(assignInput(true), ADMIN);

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      SETTINGS_READ,
      BRANCH_LOCK,
      REGISTER_NKU,
      ...OPENABLE_READS,
      'cashShift.findFirst',
      SHIFT_SHARE,
      'cashShift.findUnique',
      'cashMovement.create',
      'cashSupplierPayment.create',
    ]);
    expect(calls.indexOf(SETTINGS_READ)).toBeGreaterThan(calls.indexOf(STORE_LOCK));
    // The register is taken in its final mode up front, never SHARE first
    expect(calls).not.toContain(REGISTER_SHARE);
    expect(callArgs['cashShift.findFirst']).toEqual({ where: { registerId: REGISTER_ID, status: 'OPEN' }, select: { id: true } });
    expect(callArgs['cashMovement.create']).toMatchObject({ data: { shiftId: SHIFT_ID, type: 'INCOME', category: 'OWNER_CONTRIBUTION' } });
    expectOrderedLocksWithoutForUpdate();
  });

  it('con aporte y caja libre: caja NO KEY UPDATE → ingreso sin turno + lastClosedCash → pendiente; no toca ningún turno', async () => {
    await assignSupplierPaymentService(assignInput(true), ADMIN);

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      SETTINGS_READ,
      BRANCH_LOCK,
      REGISTER_NKU,
      ...OPENABLE_READS,
      'cashMovement.create',
      'cashRegister.update',
      'cashSupplierPayment.create',
    ]);
    expect(calls.indexOf(SETTINGS_READ)).toBeGreaterThan(calls.indexOf(STORE_LOCK));
    expect(callArgs['cashMovement.create']).toMatchObject({ data: { shiftId: null, type: 'INCOME', category: 'OWNER_CONTRIBUTION' } });
    expect(callArgs['cashRegister.update']).toMatchObject({ data: { lastClosedCash: { increment: 90000 } } });
    expect(calls).not.toContain(SHIFT_SHARE);
    expectOrderedLocksWithoutForUpdate();
  });

  it('con aporte y SOLO un turno CONFLICT sin cerrar: la caja es libre y el aporte sube lastClosedCash (no entra en el CONFLICT)', async () => {
    registerStatus = 'FREE';
    shiftRows = [{ id: 'shift-conflict', status: 'CONFLICT' }];

    await assignSupplierPaymentService(assignInput(true), ADMIN);

    expect(calls).toContain('cashRegister.update');
    expect(calls).not.toContain('cashShift.findFirst');
    expect(calls).not.toContain(SHIFT_SHARE);
  });
});

describe('corregir y cancelar: tienda → pendiente NO KEY UPDATE', () => {
  it('corregir', async () => {
    await updateSupplierPaymentService(
      { storeId: STORE_ID, supplierPaymentId: PAYMENT_ID, supplierName: 'Arcor', assignedAmount: 91000, note: null },
      ADMIN,
    );

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, PAYMENT_NKU, 'cashSupplierPayment.update']);
    expectOrderedLocksWithoutForUpdate();
  });

  it('cancelar', async () => {
    await cancelSupplierPaymentService({ storeId: STORE_ID, supplierPaymentId: PAYMENT_ID, reason: 'Duplicado' }, ADMIN);

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, PAYMENT_NKU, 'cashSupplierPayment.update']);
    expect(callArgs['cashSupplierPayment.update']).toMatchObject({ data: { status: 'CANCELLED', cancelReason: 'Duplicado' } });
    expectOrderedLocksWithoutForUpdate();
  });

  it('corregir o cancelar uno que no está PENDING: rechaza justo después del bloqueo, sin escribir', async () => {
    paymentStatus = 'PAID';

    const updateError = await rejectionOf(
      updateSupplierPaymentService({ storeId: STORE_ID, supplierPaymentId: PAYMENT_ID, supplierName: 'Arcor', assignedAmount: 91000, note: null }, ADMIN),
    );
    const cancelError = await rejectionOf(cancelSupplierPaymentService({ storeId: STORE_ID, supplierPaymentId: PAYMENT_ID, reason: 'x' }, ADMIN));

    expect(updateError).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
    expect(cancelError).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
    expect(calls).not.toContain('cashSupplierPayment.update');
  });
});

describe('pagar: tienda → lectura del turno OPEN → turno SHARE → pendiente NO KEY UPDATE → egreso → update', () => {
  it('en ese orden exacto; el turno se lee con status = OPEN solamente', async () => {
    registerStatus = 'IN_USE';
    shiftRows = [{ id: SHIFT_ID, status: 'OPEN' }];

    const result = await paySupplierPaymentService(payInput, CASHIER_ACTOR);

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      'cashShift.findFirst',
      SHIFT_SHARE,
      PAYMENT_NKU,
      'cashShift.findUnique',
      'cashMovement.create',
      'cashSupplierPayment.update',
    ]);
    expect(calls.indexOf(SHIFT_SHARE)).toBeLessThan(calls.indexOf(PAYMENT_NKU));
    expect(callArgs['cashShift.findFirst']).toEqual({ where: { registerId: REGISTER_ID, status: 'OPEN' }, select: { id: true } });
    expect(callArgs['cashMovement.create']).toMatchObject({ data: { supplierPaymentId: PAYMENT_ID, category: 'SUPPLIER_PAYMENT', type: 'EXPENSE' } });
    expect(callArgs['cashSupplierPayment.update']).toMatchObject({ data: { status: 'PAID', paidAmount: 90000 } });
    expect(result.shiftId).toBe(SHIFT_ID);
    expectOrderedLocksWithoutForUpdate();
  });

  it('con solo un turno CONFLICT sin cerrar en la caja: no hay turno (SHIFT_REQUIRED), no se bloquea nada más', async () => {
    shiftRows = [{ id: 'shift-conflict', status: 'CONFLICT' }];

    const error = await rejectionOf(paySupplierPaymentService(payInput, OWNER_ACTOR));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_SHIFT_REQUIRED);
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, 'cashShift.findFirst']);
  });

  it('con un CONFLICT y un OPEN en la misma caja: va al OPEN', async () => {
    shiftRows = [
      { id: 'shift-conflict', status: 'CONFLICT' },
      { id: SHIFT_ID, status: 'OPEN' },
    ];

    await paySupplierPaymentService(payInput, OWNER_ACTOR);

    expect(callArgs['cashMovement.create']).toMatchObject({ data: { shiftId: SHIFT_ID } });
  });

  it('un pendiente ya pagado: rechaza después de bloquearlo, sin egreso', async () => {
    shiftRows = [{ id: SHIFT_ID, status: 'OPEN' }];
    paymentStatus = 'PAID';

    const error = await rejectionOf(paySupplierPaymentService(payInput, OWNER_ACTOR));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, 'cashShift.findFirst', SHIFT_SHARE, PAYMENT_NKU]);
  });
});

describe('anular el egreso de un pendiente pagado', () => {
  it('tienda → turno SHARE → movimiento NKU → pendiente NKU → lee deletedAt de la caja → anula → reabre → desvincula', async () => {
    paymentStatus = 'PAID';

    await voidCashMovementService(voidInput, OWNER_ACTOR);

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      SHIFT_SHARE,
      MOVEMENT_NKU,
      PAYMENT_NKU,
      'cashRegister.findUnique',
      'cashMovement.update', // voids
      'cashSupplierPayment.update', // back to PENDING
      'cashMovement.update', // unlinks
    ]);
    expect(callArgs['cashSupplierPayment.update']).toMatchObject({
      where: { id: PAYMENT_ID },
      data: { status: 'PENDING', paidAmount: null, resolvedAt: null, resolvedByUserId: null },
    });
    expectOrderedLocksWithoutForUpdate();
  });

  it('excepción documentada: el desvincular es el único update que hace FOR UPDATE por el índice único, sobre la fila que ya tiene NO KEY UPDATE', async () => {
    paymentStatus = 'PAID';

    await voidCashMovementService(voidInput, OWNER_ACTOR);

    // The last `cashMovement.update` is the unlink: `supplier_payment_id` (unique) goes to null
    expect(callArgs['cashMovement.update']).toEqual({ where: { id: MOVEMENT_ID }, data: { supplierPaymentId: null }, select: { id: true } });
    // It runs after the movement's own NO KEY UPDATE, on the same row, and after the payment lock
    expect(calls.indexOf(MOVEMENT_NKU)).toBeLessThan(calls.lastIndexOf('cashMovement.update'));
    expect(calls.indexOf(PAYMENT_NKU)).toBeLessThan(calls.lastIndexOf('cashMovement.update'));
  });

  it('con la caja archivada: SUPPLIER_PAYMENT_REGISTER_ARCHIVED, antes de escribir nada (no anula, no reabre, no desvincula, no avisa)', async () => {
    paymentStatus = 'PAID';
    registerDeletedAt = new Date('2026-11-16T00:00:00Z');

    const error = await rejectionOf(voidCashMovementService(voidInput, OWNER_ACTOR));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_REGISTER_ARCHIVED);
    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, SHIFT_SHARE, MOVEMENT_NKU, PAYMENT_NKU, 'cashRegister.findUnique']);
    expect(notified).toEqual([]);
  });

  it('un egreso sin pendiente: el camino no cambia (no toma el pendiente, no lee la caja, no reabre, no desvincula)', async () => {
    movementSupplierPaymentId = null;

    await voidCashMovementService(voidInput, OWNER_ACTOR);

    expect(calls).toEqual([LOCK_TIMEOUT, STORE_LOCK, SHIFT_SHARE, MOVEMENT_NKU, 'cashMovement.update']);
  });

  it('turno cerrado, supervisor: además del reabrir y el desvincular, el ajuste MOVEMENT_VOIDED al final', async () => {
    paymentStatus = 'PAID';
    shiftStatus = 'CLOSED';

    await voidCashMovementService(voidInput, OWNER_ACTOR);

    expect(calls.slice(-4)).toEqual(['cashMovement.update', 'cashSupplierPayment.update', 'cashMovement.update', 'cashShiftAdjustment.createMany']);
    expectOrderedLocksWithoutForUpdate();
  });

  it('turno cerrado, cajero del turno: FORBIDDEN antes de tomar el pendiente', async () => {
    paymentStatus = 'PAID';
    shiftStatus = 'CLOSED';

    const error = await rejectionOf(voidCashMovementService(voidInput, CASHIER_ACTOR));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect(calls).not.toContain(PAYMENT_NKU);
  });

  it('un pendiente que ya no está PAID (no debería pasar): no se reabre, pero el egreso se desvincula igual', async () => {
    paymentStatus = 'PENDING';

    await voidCashMovementService(voidInput, OWNER_ACTOR);

    expect(calls).not.toContain('cashSupplierPayment.update');
    expect(callArgs['cashMovement.update']).toMatchObject({ data: { supplierPaymentId: null } });
  });
});
