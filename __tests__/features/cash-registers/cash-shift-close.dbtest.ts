/**
 * Cerrar turno y movimientos — contra la base de pruebas (spec §4.5, §4.7;
 * tasks.md etapa 4)
 *
 * Cada caso llama a los servicios directamente (mismo patrón que
 * `open-cash-shift.dbtest.ts` y `__tests__/features/sales/later-payments.dbtest.ts`):
 * `requireAuth` y `requireStoreAccessForAction` necesitan el contexto de una
 * request de Next y no se ejercitan acá.
 *
 * Los pagos, el reembolso y los movimientos que alimentan el "esperado" se
 * insertan directo con `prisma` (la integración real con las ventas —
 * `resolvePaymentCashShift` — es la etapa 7; acá se simula con el mismo campo,
 * `OrderPayment.cashShiftId` / `OrderRefund.cashShiftId`, que ya existe en el
 * modelo desde la migración de la etapa 1).
 *
 * La tienda principal usa el id fijo de `CASH_REGISTERS_PREVIEW_STORE_IDS[0]`
 * (spec §4.18), igual que `open-cash-shift.dbtest.ts`: en esta base de
 * pruebas, aislada de la real, no choca con nada.
 */

import { AccountType, CashMovementCategory, CashMovementType } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { autoCloseCashShiftService } from '@/features/cash-registers/services/auto-close-cash-shift.service';
import { closeCashShiftService } from '@/features/cash-registers/services/close-cash-shift.service';
import { createCashMovementService } from '@/features/cash-registers/services/create-cash-movement.service';
import { openCashShiftService } from '@/features/cash-registers/services/open-cash-shift.service';
import { revealCashShiftCloseService } from '@/features/cash-registers/services/reveal-cash-shift-close.service';
import type { CashShiftActor } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

setDefaultTimeout(60000);

const OWNER_EMAIL = 'cash-shift-close-owner@test.com';
const PREVIEW_STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];

const EMPLOYEE_EMAILS = {
  cashier: 'cash-shift-close-cashier@test.com',
  supervisor: 'cash-shift-close-supervisor@test.com',
} as const;

type EmployeeKey = keyof typeof EMPLOYEE_EMAILS;

let ownerId: string;
let branchId: string;
const employeeIds: Record<EmployeeKey, string> = {} as Record<EmployeeKey, string>;
let saleNumberCounter = 1;

async function cleanup() {
  const allEmails = [OWNER_EMAIL, ...Object.values(EMPLOYEE_EMAILS)];
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } };
  await prisma.orderRefund.deleteMany({ where });
  await prisma.orderPayment.deleteMany({ where });
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.cashMovement.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.cashShift.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.cashRegister.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.storeCashSettings.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.storeEmployee.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { email: { in: allEmails } } });
}

/** Awaits a call and returns its error message, or null. Never use expect().rejects against a real DB (see memory note). */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

function cashierActor(userId: string): CashShiftActor {
  return { userId, isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: false };
}
function supervisorActor(userId: string): CashShiftActor {
  return { userId, isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: true };
}

async function createRegister(name: string) {
  return prisma.cashRegister.create({ data: { storeId: PREVIEW_STORE_ID, branchId, name } });
}

/** Opens a shift at `openingCountedCash = 0` (matches a brand-new register's `lastClosedCash = 0`): no opening-difference reason needed. */
async function openShift(registerId: string, userId: string, isOwner = false) {
  return openCashShiftService({ storeId: PREVIEW_STORE_ID, branchId, registerId, countedCash: 0 }, { userId, isOwner });
}

/** A bare Order row (spec §4.0 doesn't need a real sale for this etapa: only OrderPayment/OrderRefund rows feed the "esperado"). */
async function createOrder() {
  const order = await prisma.order.create({
    data: { storeId: PREVIEW_STORE_ID, branchId, channel: 'POS', saleNumber: saleNumberCounter++, subtotal: 0, total: 0 },
  });
  return order.id;
}

async function addCapturedPayment(input: { orderId: string; shiftId: string; method: 'CASH' | 'CARD' | 'MERCADOPAGO'; amount: number; mpPaymentId?: string }) {
  await prisma.orderPayment.create({
    data: {
      orderId: input.orderId,
      method: input.method,
      status: 'CAPTURED',
      amount: input.amount,
      cashShiftId: input.shiftId,
      mpPaymentId: input.mpPaymentId ?? null,
      paidAt: new Date(),
    },
  });
}

async function addCashDrawerRefund(input: { orderId: string; shiftId: string; amount: number }) {
  await prisma.orderRefund.create({
    data: { orderId: input.orderId, amount: input.amount, status: 'SUCCEEDED', cashSource: 'CASH_DRAWER', cashShiftId: input.shiftId, processedAt: new Date() },
  });
}

async function methodTotalsOf(shiftId: string) {
  return prisma.cashShiftMethodTotal.findMany({ where: { shiftId }, orderBy: [{ method: 'asc' }, { mpVerified: 'asc' }] });
}

beforeAll(async () => {
  await cleanup();

  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'cashshiftcloseowner', supabaseId: 'cash-shift-close-owner' } });
  ownerId = owner.id;
  await prisma.subscription.create({ data: { userId: ownerId, accountType: AccountType.ENTERPRISE } });

  const store = await prisma.store.create({
    data: { id: PREVIEW_STORE_ID, name: 'Cash Shift Close Store', subdomain: 'cash-shift-close-test-store', ownerId },
  });
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } });
  branchId = branch.id;
  await prisma.storeCashSettings.create({ data: { storeId: store.id, mode: 'OPTIONAL', closeTolerance: 0, blindClose: true } });

  for (const key of Object.keys(EMPLOYEE_EMAILS) as EmployeeKey[]) {
    const user = await prisma.user.create({ data: { email: EMPLOYEE_EMAILS[key], username: `cashshiftclose${key}`, supabaseId: `cash-shift-close-${key}` } });
    employeeIds[key] = user.id;
  }

  await prisma.storeEmployee.createMany({
    data: [
      { storeId: store.id, userId: employeeIds.cashier, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true },
      {
        storeId: store.id,
        userId: employeeIds.supervisor,
        role: 'EMPLOYEE',
        can_operate_cash_register: true,
        can_record_cash_movements: true,
        can_supervise_cash_registers: true,
      },
    ],
  });
});

afterAll(async () => {
  await cleanup();
});

describe('cerrar con efectivo, tarjeta, MP verificado, un reembolso de caja y movimientos (esperado correcto)', () => {
  it('computa el esperado por método, lo congela en CashShiftMethodTotal y deja lastClosedCash = leftInRegister', async () => {
    await prisma.storeCashSettings.update({ where: { storeId: PREVIEW_STORE_ID }, data: { closeTolerance: 0 } });
    const register = await createRegister('T1 Caja completa');
    const shift = await openShift(register.id, employeeIds.cashier);

    const orderCash = await createOrder();
    await addCapturedPayment({ orderId: orderCash, shiftId: shift.shiftId, method: 'CASH', amount: 500 });
    const orderCard = await createOrder();
    await addCapturedPayment({ orderId: orderCard, shiftId: shift.shiftId, method: 'CARD', amount: 300 });
    const orderMp = await createOrder();
    await addCapturedPayment({ orderId: orderMp, shiftId: shift.shiftId, method: 'MERCADOPAGO', amount: 200, mpPaymentId: 'mp-t1-verified' });
    const orderRefund = await createOrder();
    await addCashDrawerRefund({ orderId: orderRefund, shiftId: shift.shiftId, amount: 50 });

    await createCashMovementService(
      { shiftId: shift.shiftId, storeId: PREVIEW_STORE_ID, type: CashMovementType.INCOME, category: CashMovementCategory.CHANGE_FUND, amount: 100, reason: 'Ingreso de cambio' },
      cashierActor(employeeIds.cashier),
    );
    await createCashMovementService(
      { shiftId: shift.shiftId, storeId: PREVIEW_STORE_ID, type: CashMovementType.EXPENSE, category: CashMovementCategory.STORE_EXPENSE, amount: 30, reason: 'Compra de insumos' },
      cashierActor(employeeIds.cashier),
    );

    // cash = 0 (opening) + 500 (CASH captured) − 50 (CASH_DRAWER refund) + 100 (income) − 30 (expense) = 520
    const result = await closeCashShiftService(
      { shiftId: shift.shiftId, storeId: PREVIEW_STORE_ID, registerId: register.id, countedCash: 520, withdrawal: 0 },
      supervisorActor(employeeIds.supervisor),
    );

    expect(result.closingExpectedCash).toBe(520);
    expect(result.closingDifference).toBe(0);
    expect(result.leftInRegister).toBe(520);

    const totals = await methodTotalsOf(shift.shiftId);
    const cashRow = totals.find((row) => row.method === 'CASH');
    expect(cashRow?.collected.toNumber()).toBe(500);
    expect(cashRow?.refunded.toNumber()).toBe(50);
    expect(cashRow?.movementsNet.toNumber()).toBe(70);
    expect(cashRow?.expected.toNumber()).toBe(520);
    expect(cashRow?.declared?.toNumber()).toBe(520);

    const cardRow = totals.find((row) => row.method === 'CARD');
    expect(cardRow?.collected.toNumber()).toBe(300);
    expect(cardRow?.expected.toNumber()).toBe(300);
    expect(cardRow?.declared).toBeNull();

    const mpRow = totals.find((row) => row.method === 'MERCADOPAGO');
    expect(mpRow?.mpVerified).toBe(true);
    expect(mpRow?.collected.toNumber()).toBe(200);
    expect(mpRow?.expected.toNumber()).toBe(200);
    expect(mpRow?.declared).toBeNull(); // verified by MP: never declared

    const updatedRegister = await prisma.cashRegister.findUniqueOrThrow({ where: { id: register.id } });
    expect(updatedRegister.lastClosedCash.toNumber()).toBe(520);
  });
});

describe('motivo según tolerancia (CASH_SHIFT_CLOSE_REASON_REQUIRED)', () => {
  it('rechaza una diferencia sobre la tolerancia sin motivo, y acepta con motivo', async () => {
    await prisma.storeCashSettings.update({ where: { storeId: PREVIEW_STORE_ID }, data: { closeTolerance: 50 } });
    const register = await createRegister('T2 Caja tolerancia');
    const shift = await openShift(register.id, ownerId, true);

    const withoutReason = await rejectionOf(
      closeCashShiftService({ shiftId: shift.shiftId, storeId: PREVIEW_STORE_ID, registerId: register.id, countedCash: 100, withdrawal: 0 }, {
        userId: ownerId,
        isOwner: true,
        canOperate: true,
        canRecordMovements: true,
        isSupervisor: true,
      }),
    );
    expect(withoutReason).toBe(CASH_REGISTERS_ERROR_MESSAGES.CLOSE_REASON_REQUIRED);

    const result = await closeCashShiftService(
      { shiftId: shift.shiftId, storeId: PREVIEW_STORE_ID, registerId: register.id, countedCash: 100, differenceReason: 'Faltante por vuelto mal dado', withdrawal: 0 },
      { userId: ownerId, isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true },
    );
    expect(result.closingDifference).toBe(100);

    await prisma.storeCashSettings.update({ where: { storeId: PREVIEW_STORE_ID }, data: { closeTolerance: 0 } });
  });
});

describe('retiro mayor al conteo rechazado (CASH_SHIFT_WITHDRAWAL_EXCEEDS_COUNT)', () => {
  it('rechaza un retiro de cierre mayor que lo contado', async () => {
    const register = await createRegister('T3 Caja retiro excesivo');
    const shift = await openShift(register.id, ownerId, true);

    // countedCash matches the expected (0, no payments): the difference check
    // never kicks in, so this isolates the withdrawal check on its own.
    const error = await rejectionOf(
      closeCashShiftService({ shiftId: shift.shiftId, storeId: PREVIEW_STORE_ID, registerId: register.id, countedCash: 0, withdrawal: 50 }, {
        userId: ownerId,
        isOwner: true,
        canOperate: true,
        canRecordMovements: true,
        isSupervisor: true,
      }),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.WITHDRAWAL_EXCEEDS_COUNT);
  });
});

describe('revelar guarda el primer conteo y no lo pisa', () => {
  it('una segunda llamada a revelar con otro monto no cambia la diferencia ya mostrada', async () => {
    const register = await createRegister('T4 Caja revelar');
    const shift = await openShift(register.id, employeeIds.cashier);

    const first = await revealCashShiftCloseService({ storeId: PREVIEW_STORE_ID, shiftId: shift.shiftId, countedCash: 900 }, cashierActor(employeeIds.cashier));
    expect(first.expectedCash).toBe(0);
    expect(first.difference).toBe(900);

    const second = await revealCashShiftCloseService({ storeId: PREVIEW_STORE_ID, shiftId: shift.shiftId, countedCash: 50 }, cashierActor(employeeIds.cashier));
    // Still 900 (the first count), NOT 50 — "si ya estaba, no lo pisa"
    expect(second.difference).toBe(900);

    const stored = await prisma.cashShift.findUniqueOrThrow({ where: { id: shift.shiftId } });
    expect(stored.revealedCountedCash?.toNumber()).toBe(900);

    // Frees the cashier's one-open-shift-per-store slot for the tests below.
    await closeCashShiftService(
      { shiftId: shift.shiftId, storeId: PREVIEW_STORE_ID, registerId: register.id, countedCash: 0, differenceReason: 'cierre de limpieza', withdrawal: 0 },
      supervisorActor(employeeIds.supervisor),
    );
  });
});

describe('un supervisor cierra su propio turno sin revelar (Q1)', () => {
  it('con cierre ciego prendido, el supervisor no necesita revelar para cerrar su propio turno', async () => {
    const register = await createRegister('T5 Caja supervisor');
    const shift = await openShift(register.id, employeeIds.supervisor);

    const result = await closeCashShiftService(
      { shiftId: shift.shiftId, storeId: PREVIEW_STORE_ID, registerId: register.id, countedCash: 0, withdrawal: 0 },
      supervisorActor(employeeIds.supervisor),
    );

    expect(result.closingDifference).toBe(0);
  });
});

describe('movimiento después de revelar queda marcado (recordedAfterReveal)', () => {
  it('un movimiento creado después de revelar tiene recordedAfterReveal = true', async () => {
    const register = await createRegister('T6 Caja movimiento después de revelar');
    const shift = await openShift(register.id, employeeIds.cashier);

    await revealCashShiftCloseService({ storeId: PREVIEW_STORE_ID, shiftId: shift.shiftId, countedCash: 0 }, cashierActor(employeeIds.cashier));

    const movement = await createCashMovementService(
      { shiftId: shift.shiftId, storeId: PREVIEW_STORE_ID, type: CashMovementType.EXPENSE, category: CashMovementCategory.OTHER_EXPENSE, amount: 10, reason: 'Después de revelar' },
      cashierActor(employeeIds.cashier),
    );

    const stored = await prisma.cashMovement.findUniqueOrThrow({ where: { id: movement.id } });
    expect(stored.recordedAfterReveal).toBe(true);

    // Frees the cashier's one-open-shift-per-store slot for the tests below.
    await closeCashShiftService(
      { shiftId: shift.shiftId, storeId: PREVIEW_STORE_ID, registerId: register.id, countedCash: 0, differenceReason: 'cierre de limpieza', withdrawal: 0 },
      supervisorActor(employeeIds.supervisor),
    );
  });
});

describe('movimiento en turno cerrado rechazado (CASH_SHIFT_NOT_OPEN)', () => {
  it('rechaza registrar un movimiento sobre un turno ya cerrado', async () => {
    const register = await createRegister('T7 Caja movimiento turno cerrado');
    const shift = await openShift(register.id, employeeIds.cashier);
    await closeCashShiftService({ shiftId: shift.shiftId, storeId: PREVIEW_STORE_ID, registerId: register.id, countedCash: 0, withdrawal: 0 }, supervisorActor(employeeIds.supervisor));

    const error = await rejectionOf(
      createCashMovementService(
        { shiftId: shift.shiftId, storeId: PREVIEW_STORE_ID, type: CashMovementType.EXPENSE, category: CashMovementCategory.OTHER_EXPENSE, amount: 10, reason: 'Turno cerrado' },
        cashierActor(employeeIds.cashier),
      ),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);
  });
});

describe('cierre sin conteo (autoCloseCashShiftService)', () => {
  it('deja lastClosedCash = esperado, sin conteo ni retiro', async () => {
    const register = await createRegister('T8 Caja cierre sin conteo');
    const shift = await openShift(register.id, employeeIds.cashier);
    const order = await createOrder();
    await addCapturedPayment({ orderId: order, shiftId: shift.shiftId, method: 'CASH', amount: 777 });

    const result = await prisma.$transaction((tx) => autoCloseCashShiftService(tx, shift.shiftId, 'AUTO_EMPLOYEE_DEACTIVATED'));

    expect(result?.closingExpectedCash).toBe(777);
    const stored = await prisma.cashShift.findUniqueOrThrow({ where: { id: shift.shiftId } });
    expect(stored.status).toBe('CLOSED');
    expect(stored.closingCountedCash).toBeNull();
    expect(stored.closingDifference).toBeNull();
    expect(stored.leftInRegister?.toNumber()).toBe(777);
    expect(stored.closeKind).toBe('AUTO_EMPLOYEE_DEACTIVATED');

    const updatedRegister = await prisma.cashRegister.findUniqueOrThrow({ where: { id: register.id } });
    expect(updatedRegister.lastClosedCash.toNumber()).toBe(777);
  });

  it('sobre un turno ya cerrado no hace nada (no pisa lo que ya quedó)', async () => {
    const register = await createRegister('T9 Caja cierre sin conteo repetido');
    const shift = await openShift(register.id, employeeIds.cashier);

    const first = await prisma.$transaction((tx) => autoCloseCashShiftService(tx, shift.shiftId, 'AUTO_PERMISSION_REMOVED'));
    expect(first?.closingExpectedCash).toBe(0);

    // Manually bump lastClosedCash to prove the second call never touches it again.
    await prisma.cashRegister.update({ where: { id: register.id }, data: { lastClosedCash: 999 } });

    const second = await prisma.$transaction((tx) => autoCloseCashShiftService(tx, shift.shiftId, 'AUTO_STORE_CLOSED'));
    expect(second).toBeNull();

    const updatedRegister = await prisma.cashRegister.findUniqueOrThrow({ where: { id: register.id } });
    expect(updatedRegister.lastClosedCash.toNumber()).toBe(999);
    const stored = await prisma.cashShift.findUniqueOrThrow({ where: { id: shift.shiftId } });
    expect(stored.closeKind).toBe('AUTO_PERMISSION_REMOVED'); // unchanged — the second call never wrote anything
  });
});
