/**
 * Cambios, anulaciones y reembolsos locales con turno — contra la base de pruebas
 * (spec §4.7, §4.9, §4.10; tasks.md etapa 8a)
 *
 * - Cambiar método (R6): turno abierto (su cajero sí, otro cajero no, un
 *   supervisor sí, sin ajuste); turno cerrado (el cajero no; un supervisor o el
 *   dueño con motivo; dos ajustes −viejo +nuevo con un solo `groupId`; el pago
 *   nuevo hereda turno y `paidAt`; el cierre no se reescribe); pago "sin caja".
 * - Anular pago: igual, con un solo ajuste `PAYMENT_VOIDED`.
 * - Reembolso local: desde el cajón (sale del turno de hoy aunque la venta sea
 *   vieja, y baja el esperado del cierre), fuera del cajón (no lo baja), sin
 *   `cashSource` rechazado, empleado sin turno rechazado en `OPTIONAL` y
 *   `REQUIRED`, dueño sin caja.
 * - Seña devuelta al cancelar: desde la caja, fuera de la caja, sin `cashSource`
 *   (nada se cancela), sin turno (nada se cancela), la seña que se queda.
 * - Anular un movimiento de un turno cerrado: el cajero no (FORBIDDEN), un
 *   supervisor sí (ajuste `MOVEMENT_VOIDED` con el signo contrario).
 * - Anular con el turno abierto (etapa 10): el cajero del turno necesita
 *   "Registrar movimientos"; el dueño y un supervisor, no; otro cajero, nunca.
 * - "Sin cajas" y tienda fuera de la bandera: todo como antes, sin `cashSource`
 *   ni ajustes.
 * - Carrera: cambiar el método de un pago y cerrar su turno a la vez.
 *
 * Crea y borra filas reales: corre solo con `bun run test:db`
 * (agent-os/test-database.md). Una tienda de "vista previa" (la bandera) y otra
 * común para el caso fuera de la bandera, las dos del mismo dueño; todo se
 * limpia filtrando por dueño o por tienda. Los servicios se llaman directo
 * (`requireAuth` necesita el contexto de una request de Next).
 */

import { AccountType, CashMovementCategory, CashMovementType, Prisma, type CashRegisterMode } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { closeCashShiftService } from '@/features/cash-registers/services/close-cash-shift.service';
import { createCashMovementService } from '@/features/cash-registers/services/create-cash-movement.service';
import { openCashShiftService } from '@/features/cash-registers/services/open-cash-shift.service';
import { voidCashMovementService } from '@/features/cash-registers/services/void-cash-movement.service';
import type { CashActorContext, CashShiftActor } from '@/features/cash-registers/types/cash-registers.types';
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages';
import { cancelOrderService } from '@/features/sales/services/cancel-order.service';
import { changeOrderPaymentMethodService } from '@/features/sales/services/change-order-payment-method.service';
import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service';
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service';
import { voidOrderPaymentService } from '@/features/sales/services/void-order-payment.service';
import type { PosOrderInput } from '@/features/sales/types';
import { prisma } from '@/lib/prisma';

setDefaultTimeout(120000);

const OWNER_EMAIL = 'payment-changes-owner@test.com';
const EMPLOYEE_EMAILS = {
  cashier: 'payment-changes-cashier@test.com',
  other: 'payment-changes-other@test.com',
  supervisor: 'payment-changes-supervisor@test.com',
} as const;
type EmployeeKey = keyof typeof EMPLOYEE_EMAILS;

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
// Store outside the release flag: `getStoreCashSettingsData` forces DISABLED for it
const OUTSIDE_STORE_SUBDOMAIN = 'payment-changes-outside-test-store';

let ownerId: string;
const employeeIds = {} as Record<EmployeeKey, string>;
let branchId: string;
let branch2Id: string;
let register1Id: string;
let register2Id: string;
let productId: string;
let variantId: string;

let outsideStoreId: string;
let outsideBranchId: string;
let outsideProductId: string;
let outsideVariantId: string;

const cashierCash: CashActorContext = { isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: false };
const supervisorCash: CashActorContext = { isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: true };
const ownerCash: CashActorContext = { isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true };

function shiftActor(userId: string, supervisor = false): CashShiftActor {
  return { userId, isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: supervisor };
}

async function cleanup() {
  const orderWhere = { order: { store: { owner: { email: OWNER_EMAIL } } } };
  const storeWhere = { store: { owner: { email: OWNER_EMAIL } } };
  await prisma.orderEvent.deleteMany({ where: orderWhere });
  await prisma.orderRefund.deleteMany({ where: orderWhere });
  await prisma.orderCancellation.deleteMany({ where: orderWhere });
  await prisma.orderPayment.deleteMany({ where: orderWhere });
  await prisma.orderItem.deleteMany({ where: orderWhere });
  await prisma.orderFulfillment.deleteMany({ where: orderWhere });
  await prisma.order.deleteMany({ where: storeWhere });
  await prisma.cashMovement.deleteMany({ where: storeWhere });
  await prisma.cashShift.deleteMany({ where: storeWhere });
  await prisma.cashRegister.deleteMany({ where: storeWhere });
  await prisma.storeCashSettings.deleteMany({ where: storeWhere });
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email: OWNER_EMAIL } } } } });
  await prisma.product.deleteMany({ where: storeWhere });
  await prisma.storeEmployee.deleteMany({ where: storeWhere });
  await prisma.branch.deleteMany({ where: storeWhere });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, ...Object.values(EMPLOYEE_EMAILS)] } } });
}

async function setMode(mode: CashRegisterMode, storeId = STORE_ID) {
  await prisma.storeCashSettings.upsert({
    where: { storeId },
    create: { storeId, mode, closeTolerance: 0, blindClose: true },
    update: { mode },
  });
}

/** Closes whatever is open in the store, so each test starts with nobody on a shift. */
async function closeAllShifts() {
  await prisma.cashShift.updateMany({
    where: { storeId: STORE_ID, status: 'OPEN' },
    data: { status: 'CLOSED', closedAt: new Date(), closeKind: 'COUNTED', closingExpectedCash: 0, closingCountedCash: 0, closingDifference: 0, closedByUserId: ownerId },
  });
}

async function openShift(registerId: string, userId: string, onBranchId = branchId) {
  // A close leaves the counted cash in the register: opening with 0 would ask for a reason
  await prisma.cashRegister.updateMany({ where: { storeId: STORE_ID }, data: { lastClosedCash: 0 } });
  return openCashShiftService({ storeId: STORE_ID, branchId: onBranchId, registerId, countedCash: 0 }, { userId, isOwner: false });
}

/** Closes a shift through the real service (a supervisor closing, so there is no blind-close step). */
async function closeShift(shiftId: string, countedCash: number) {
  const shift = await prisma.cashShift.findUniqueOrThrow({ where: { id: shiftId } });
  return closeCashShiftService(
    { shiftId, storeId: STORE_ID, registerId: shift.registerId, countedCash, differenceReason: 'prueba', withdrawal: 0 },
    shiftActor(employeeIds.supervisor, true),
  );
}

function sale(overrides: Partial<PosOrderInput> = {}): PosOrderInput {
  return {
    storeId: STORE_ID,
    branchId,
    items: [{ variantId, productId, quantity: 1, price: 1000 }],
    payments: [{ method: 'CASH', amount: 1000 }],
    ...overrides,
  };
}

/** A reservation with a cash deposit: the order stays open, so its payment can be voided and the deposit given back on cancelling. */
function reservation(amount = 200): PosOrderInput {
  return sale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount }] });
}

async function paymentsOf(orderId: string) {
  return prisma.orderPayment.findMany({ where: { orderId }, orderBy: { createdAt: 'asc' } });
}

async function adjustmentsOf(shiftId: string) {
  return prisma.cashShiftAdjustment.findMany({ where: { shiftId }, orderBy: [{ createdAt: 'asc' }, { amount: 'asc' }] });
}

async function refundsOf(orderId: string) {
  return prisma.orderRefund.findMany({ where: { orderId }, orderBy: { createdAt: 'asc' } });
}

async function orderOf(orderId: string) {
  return prisma.order.findUniqueOrThrow({ where: { id: orderId } });
}

/** Awaits a promise and returns its error message, or null. Not `expect().rejects`: it hangs bun with Prisma. */
async function errorOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

const change = (userId: string, orderId: string, paymentId: string, actor: CashActorContext | undefined, reason?: string, newMethod: 'CARD' | 'CASH' | 'TRANSFER' = 'CARD') =>
  changeOrderPaymentMethodService(userId, STORE_ID, { orderId, paymentId, newMethod, reason, cashActor: actor });

const voidPayment = (userId: string, orderId: string, paymentId: string, actor: CashActorContext | undefined, reason?: string) =>
  voidOrderPaymentService(userId, STORE_ID, { orderId, paymentId, reason, cashActor: actor });

const refund = (userId: string, orderId: string, amount: number, cashSource: 'CASH_DRAWER' | 'OUTSIDE_DRAWER' | null | undefined, actor: CashActorContext | undefined) =>
  createOrderRefundService({ orderId, amount: new Prisma.Decimal(amount), reason: 'Devolución', actorUserId: userId, cashSource, cashActor: actor });

const cancelWithDeposit = (
  userId: string,
  orderId: string,
  depositDecision: { choice: 'REFUND'; cashSource?: 'CASH_DRAWER' | 'OUTSIDE_DRAWER' | null } | { choice: 'KEEP'; reason: string },
  actor: CashActorContext | undefined,
) => cancelOrderService({ orderId, cancelledByUserId: userId, reasonCode: 'CUSTOMER_REQUEST', stockReturnMode: 'NONE', depositDecision, cashActor: actor });

beforeAll(async () => {
  await cleanup();

  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'paymentchangesowner', supabaseId: 'payment-changes-owner' } });
  ownerId = owner.id;
  await prisma.subscription.create({ data: { userId: owner.id, accountType: AccountType.ENTERPRISE } });

  const store = await prisma.store.create({
    data: { id: STORE_ID, name: 'Payment Changes Store', subdomain: 'payment-changes-test-store', ownerId: owner.id },
  });
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } });
  const branch2 = await prisma.branch.create({ data: { name: 'Second', storeId: store.id } });
  branchId = branch.id;
  branch2Id = branch2.id;
  await prisma.branchPaymentMethod.createMany({
    data: [
      { branchId: branch.id, method: 'CASH' },
      { branchId: branch.id, method: 'CARD' },
      { branchId: branch.id, method: 'TRANSFER' },
      { branchId: branch2.id, method: 'CASH' },
      { branchId: branch2.id, method: 'CARD' },
    ],
  });
  await prisma.storeCheckoutSettings.upsert({
    where: { storeId: store.id },
    create: { storeId: store.id, multiplePaymentsEnabled: true },
    update: { multiplePaymentsEnabled: true },
  });

  register1Id = (await prisma.cashRegister.create({ data: { storeId: store.id, branchId: branch.id, name: 'R1' } })).id;
  register2Id = (await prisma.cashRegister.create({ data: { storeId: store.id, branchId: branch2.id, name: 'R2' } })).id;

  for (const key of Object.keys(EMPLOYEE_EMAILS) as EmployeeKey[]) {
    const user = await prisma.user.create({ data: { email: EMPLOYEE_EMAILS[key], username: `paymentchanges${key}`, supabaseId: `payment-changes-${key}` } });
    employeeIds[key] = user.id;
  }
  await prisma.storeEmployee.createMany({
    data: [
      { storeId: store.id, userId: employeeIds.cashier, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true, can_create_orders: true, can_update_orders: true, can_process_refunds: true },
      { storeId: store.id, userId: employeeIds.other, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true, can_create_orders: true, can_update_orders: true, can_process_refunds: true },
      { storeId: store.id, userId: employeeIds.supervisor, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true, can_supervise_cash_registers: true, can_update_orders: true, can_process_refunds: true },
    ],
  });

  const product = await prisma.product.create({ data: { name: 'Remera', slug: 'remera-payment-changes', storeId: store.id, status: 'ACTIVE', trackInventory: false } });
  const variant = await prisma.productVariant.create({ data: { sku: 'PAYMENT-CHANGES-REMERA', price: 1000, productId: product.id, storeId: store.id } });
  productId = product.id;
  variantId = variant.id;

  // A second store, of the same owner, outside the release flag
  const outside = await prisma.store.create({ data: { name: 'Outside The Flag', subdomain: OUTSIDE_STORE_SUBDOMAIN, ownerId: owner.id } });
  const outsideBranch = await prisma.branch.create({ data: { name: 'Main', storeId: outside.id, isMain: true } });
  await prisma.branchPaymentMethod.createMany({
    data: [
      { branchId: outsideBranch.id, method: 'CASH' },
      { branchId: outsideBranch.id, method: 'CARD' },
    ],
  });
  // The row says REQUIRED, but the store is outside the flag: it must behave as "Sin cajas"
  await prisma.storeCashSettings.create({ data: { storeId: outside.id, mode: 'REQUIRED', closeTolerance: 0, blindClose: true } });
  const outsideProduct = await prisma.product.create({ data: { name: 'Gorra', slug: 'gorra-payment-changes', storeId: outside.id, status: 'ACTIVE', trackInventory: false } });
  const outsideVariant = await prisma.productVariant.create({ data: { sku: 'PAYMENT-CHANGES-GORRA', price: 1000, productId: outsideProduct.id, storeId: outside.id } });
  outsideStoreId = outside.id;
  outsideBranchId = outsideBranch.id;
  outsideProductId = outsideProduct.id;
  outsideVariantId = outsideVariant.id;
});

afterAll(async () => {
  await cleanup();
});

describe('cambiar el método de un pago de un turno abierto', () => {
  it('su cajero puede: el pago viejo queda CANCELLED, el nuevo hereda turno y paidAt, y no hay ajuste', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);
    const [original] = await paymentsOf(orderId);

    const result = await change(employeeIds.cashier, orderId, original.id, cashierCash);

    expect(result.paymentStatus).toBe('PAID');
    const payments = await paymentsOf(orderId);
    expect(payments.map((p) => [p.method, p.status])).toEqual([['CASH', 'CANCELLED'], ['CARD', 'CAPTURED']]);
    const [, replacement] = payments;
    expect(replacement.cashShiftId).toBe(shift.shiftId);
    expect(replacement.paidAt!.getTime()).toBe(original.paidAt!.getTime());
    expect(replacement.amount.toNumber()).toBe(1000);
    expect(await adjustmentsOf(shift.shiftId)).toHaveLength(0);
  });

  it('otro cajero queda rechazado (CASH_SHIFT_PAYMENT_LOCKED) y no se toca nada; un supervisor sí puede', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);
    const [original] = await paymentsOf(orderId);

    expect(await errorOf(change(employeeIds.other, orderId, original.id, cashierCash))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_PAYMENT_LOCKED);

    const untouched = await paymentsOf(orderId);
    expect(untouched.map((p) => [p.id, p.status])).toEqual([[original.id, 'CAPTURED']]);
    expect((await prisma.orderEvent.count({ where: { orderId, type: 'PAYMENT_METHOD_CHANGED' } }))).toBe(0);

    await change(employeeIds.supervisor, orderId, original.id, supervisorCash);

    expect((await paymentsOf(orderId)).map((p) => [p.method, p.status])).toEqual([['CASH', 'CANCELLED'], ['CARD', 'CAPTURED']]);
    expect(await adjustmentsOf(shift.shiftId)).toHaveLength(0);
  });

  it('sin el contexto de caja (quien llama no lo pasa) solo puede el cajero del turno', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);
    const [original] = await paymentsOf(orderId);

    expect(await errorOf(change(employeeIds.other, orderId, original.id, undefined))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_PAYMENT_LOCKED);
    expect(await errorOf(change(employeeIds.cashier, orderId, original.id, undefined))).toBeNull();
  });
});

describe('cambiar el método de un pago de un turno cerrado', () => {
  async function soldAndClosed() {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);
    await closeShift(shift.shiftId, 1000);
    const [payment] = await paymentsOf(orderId);
    return { shiftId: shift.shiftId, orderId, payment };
  }

  it('el supervisor con motivo: dos ajustes (−efectivo, +tarjeta) con un solo groupId; el pago nuevo hereda turno y hora; el cierre no se reescribe', async () => {
    const { shiftId, orderId, payment } = await soldAndClosed();
    const closedBefore = await prisma.cashShift.findUniqueOrThrow({ where: { id: shiftId } });

    await change(employeeIds.supervisor, orderId, payment.id, supervisorCash, 'Era tarjeta, no efectivo');

    const payments = await paymentsOf(orderId);
    expect(payments.map((p) => [p.method, p.status])).toEqual([['CASH', 'CANCELLED'], ['CARD', 'CAPTURED']]);
    expect(payments[1].cashShiftId).toBe(shiftId);
    expect(payments[1].paidAt!.getTime()).toBe(payment.paidAt!.getTime());

    const adjustments = await adjustmentsOf(shiftId);
    expect(adjustments.map((a) => [a.kind, a.method, a.amount.toNumber()]).sort((a, b) => String(a[1]).localeCompare(String(b[1])))).toEqual([
      ['PAYMENT_METHOD_CHANGED', 'CARD', 1000],
      ['PAYMENT_METHOD_CHANGED', 'CASH', -1000],
    ]);
    expect(new Set(adjustments.map((a) => a.groupId)).size).toBe(1);
    expect(adjustments.every((a) => a.orderId === orderId && a.orderPaymentId === payments[1].id && a.actorUserId === employeeIds.supervisor && a.reason === 'Era tarjeta, no efectivo')).toBe(true);

    const closedAfter = await prisma.cashShift.findUniqueOrThrow({ where: { id: shiftId } });
    expect(closedAfter.closingExpectedCash!.toNumber()).toBe(closedBefore.closingExpectedCash!.toNumber());
    expect(closedAfter.closedAt!.getTime()).toBe(closedBefore.closedAt!.getTime());
  });

  it('el dueño con motivo también puede (aunque no sea de ese turno)', async () => {
    const { shiftId, orderId, payment } = await soldAndClosed();

    await change(ownerId, orderId, payment.id, ownerCash, 'Corrección del dueño');

    const adjustments = await adjustmentsOf(shiftId);
    expect(adjustments).toHaveLength(2);
    expect(adjustments.every((a) => a.actorUserId === ownerId)).toBe(true);
  });

  it('el cajero del turno no puede (CASH_SHIFT_CLOSED_PAYMENT_LOCKED), ni con motivo: nada cambia', async () => {
    const { shiftId, orderId, payment } = await soldAndClosed();

    expect(await errorOf(change(employeeIds.cashier, orderId, payment.id, cashierCash, 'Era tarjeta'))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CLOSED_PAYMENT_LOCKED);

    expect((await paymentsOf(orderId)).map((p) => [p.id, p.status])).toEqual([[payment.id, 'CAPTURED']]);
    expect(await adjustmentsOf(shiftId)).toHaveLength(0);
  });

  it('el supervisor sin motivo (o con motivo en blanco) queda rechazado (ADJUSTMENT_REASON_REQUIRED): nada cambia', async () => {
    const { shiftId, orderId, payment } = await soldAndClosed();

    for (const reason of [undefined, '   ']) {
      expect(await errorOf(change(employeeIds.supervisor, orderId, payment.id, supervisorCash, reason))).toBe(CASH_REGISTERS_ERROR_MESSAGES.ADJUSTMENT_REASON_REQUIRED);
    }

    expect((await paymentsOf(orderId)).map((p) => [p.id, p.status])).toEqual([[payment.id, 'CAPTURED']]);
    expect(await adjustmentsOf(shiftId)).toHaveLength(0);
  });

  it('cambiar al mismo método no escribe ni ajusta nada, aunque sea el cajero (no hay nada que cambiar)', async () => {
    const { shiftId, orderId, payment } = await soldAndClosed();

    expect(await errorOf(change(employeeIds.cashier, orderId, payment.id, cashierCash, undefined, 'CASH'))).toBeNull();

    expect((await paymentsOf(orderId)).map((p) => [p.id, p.status])).toEqual([[payment.id, 'CAPTURED']]);
    expect(await adjustmentsOf(shiftId)).toHaveLength(0);
  });

  it('un pago con dos métodos: cambiar solo el de efectivo ajusta solo ese monto', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, sale({ payments: [{ method: 'CASH', amount: 400 }, { method: 'CARD', amount: 600 }] }), cashierCash);
    await closeShift(shift.shiftId, 400);
    const cashPayment = (await paymentsOf(orderId)).find((p) => p.method === 'CASH')!;

    await change(employeeIds.supervisor, orderId, cashPayment.id, supervisorCash, 'Era transferencia', 'TRANSFER');

    const adjustments = await adjustmentsOf(shift.shiftId);
    expect(adjustments.map((a) => [a.method, a.amount.toNumber()]).sort((a, b) => String(a[0]).localeCompare(String(b[0])))).toEqual([
      ['CASH', -400],
      ['TRANSFER', 400],
    ]);
  });
});

describe('anular el pago de una seña', () => {
  it('turno abierto: su cajero anula sin ajuste; otro cajero queda rechazado (CASH_SHIFT_PAYMENT_LOCKED); el supervisor puede', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    const first = await createPosOrderService(employeeIds.cashier, reservation(), cashierCash);
    const second = await createPosOrderService(employeeIds.cashier, reservation(), cashierCash);
    const [firstPayment] = await paymentsOf(first.orderId);
    const [secondPayment] = await paymentsOf(second.orderId);

    expect(await errorOf(voidPayment(employeeIds.other, first.orderId, firstPayment.id, cashierCash))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_PAYMENT_LOCKED);
    expect((await paymentsOf(first.orderId))[0].status).toBe('CAPTURED');

    const result = await voidPayment(employeeIds.cashier, first.orderId, firstPayment.id, cashierCash);
    expect(result.paymentStatus).toBe('UNPAID');
    expect((await paymentsOf(first.orderId))[0].status).toBe('CANCELLED');

    await voidPayment(employeeIds.supervisor, second.orderId, secondPayment.id, supervisorCash);
    expect((await paymentsOf(second.orderId))[0].status).toBe('CANCELLED');
    expect(await adjustmentsOf(shift.shiftId)).toHaveLength(0);
  });

  it('turno cerrado, el supervisor con motivo: un solo ajuste PAYMENT_VOIDED (−seña) ligado al pago', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, reservation(200), cashierCash);
    await closeShift(shift.shiftId, 200);
    const [payment] = await paymentsOf(orderId);

    const result = await voidPayment(employeeIds.supervisor, orderId, payment.id, supervisorCash, 'Seña cobrada por error');

    expect(result.paymentStatus).toBe('UNPAID');
    expect((await paymentsOf(orderId))[0].status).toBe('CANCELLED');
    const adjustments = await adjustmentsOf(shift.shiftId);
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0]).toMatchObject({ kind: 'PAYMENT_VOIDED', method: 'CASH', orderId, orderPaymentId: payment.id, actorUserId: employeeIds.supervisor, reason: 'Seña cobrada por error' });
    expect(adjustments[0].amount.toNumber()).toBe(-200);
  });

  it('turno cerrado: el cajero no puede, y el supervisor sin motivo tampoco; el pago sigue CAPTURED', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, reservation(200), cashierCash);
    await closeShift(shift.shiftId, 200);
    const [payment] = await paymentsOf(orderId);

    expect(await errorOf(voidPayment(employeeIds.cashier, orderId, payment.id, cashierCash, 'Error'))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CLOSED_PAYMENT_LOCKED);
    expect(await errorOf(voidPayment(employeeIds.supervisor, orderId, payment.id, supervisorCash))).toBe(CASH_REGISTERS_ERROR_MESSAGES.ADJUSTMENT_REASON_REQUIRED);

    expect((await paymentsOf(orderId))[0].status).toBe('CAPTURED');
    expect(await adjustmentsOf(shift.shiftId)).toHaveLength(0);
    expect((await orderOf(orderId)).paymentStatus).not.toBe('UNPAID');
  });
});

describe('reembolso local', () => {
  it('desde el cajón de una venta vieja: sale del turno de hoy, no del turno de la venta', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const oldShift = await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);
    await closeShift(oldShift.shiftId, 1000);
    const todaysShift = await openShift(register1Id, employeeIds.cashier);

    const result = await refund(employeeIds.cashier, orderId, 300, 'CASH_DRAWER', cashierCash);

    const [row] = await refundsOf(orderId);
    expect(row.id).toBe(result.refund.id);
    expect(row).toMatchObject({ cashSource: 'CASH_DRAWER', cashShiftId: todaysShift.shiftId, status: 'SUCCEEDED' });
    expect(row.amount.toNumber()).toBe(300);
    // The closed shift of the sale is not touched
    expect(await adjustmentsOf(oldShift.shiftId)).toHaveLength(0);
  });

  it('desde el cajón baja el esperado del cierre; fuera del cajón no', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    const first = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);
    const second = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);

    await refund(employeeIds.cashier, first.orderId, 300, 'CASH_DRAWER', cashierCash);
    await refund(employeeIds.cashier, second.orderId, 500, 'OUTSIDE_DRAWER', cashierCash);

    // 2000 collected − 300 out of the drawer; the 500 left from outside it
    const closed = await closeShift(shift.shiftId, 1700);
    expect(closed.closingExpectedCash).toBe(1700);
    expect(closed.closingDifference).toBe(0);
  });

  it('fuera del cajón: queda con cashSource OUTSIDE_DRAWER y sin turno, aunque haya un turno abierto', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);

    await refund(employeeIds.cashier, orderId, 100, 'OUTSIDE_DRAWER', cashierCash);

    expect((await refundsOf(orderId))[0]).toMatchObject({ cashSource: 'OUTSIDE_DRAWER', cashShiftId: null });
  });

  it('con cajas encendidas y sin cashSource: rechazado (REFUND_CASH_SOURCE_REQUIRED) en OPTIONAL y REQUIRED; no se crea el reembolso', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);

    for (const mode of ['OPTIONAL', 'REQUIRED'] as const) {
      await setMode(mode);
      expect(await errorOf(refund(employeeIds.cashier, orderId, 100, null, cashierCash))).toBe(CASH_REGISTERS_ERROR_MESSAGES.REFUND_CASH_SOURCE_REQUIRED);
      expect(await errorOf(refund(ownerId, orderId, 100, undefined, ownerCash))).toBe(CASH_REGISTERS_ERROR_MESSAGES.REFUND_CASH_SOURCE_REQUIRED);
    }

    expect(await refundsOf(orderId)).toHaveLength(0);
    expect((await orderOf(orderId)).paymentStatus).toBe('PAID');
    await setMode('OPTIONAL');
  });

  it('un empleado sin turno que quiere sacar del cajón: rechazado (CASH_SHIFT_REQUIRED_FOR_CASH) en OPTIONAL y en REQUIRED; fuera del cajón sí puede', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const { orderId } = await createPosOrderService(ownerId, sale(), ownerCash);

    for (const mode of ['OPTIONAL', 'REQUIRED'] as const) {
      await setMode(mode);
      expect(await errorOf(refund(employeeIds.cashier, orderId, 100, 'CASH_DRAWER', cashierCash))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED_FOR_CASH);
    }
    expect(await refundsOf(orderId)).toHaveLength(0);

    expect(await errorOf(refund(employeeIds.cashier, orderId, 100, 'OUTSIDE_DRAWER', cashierCash))).toBeNull();
    expect((await refundsOf(orderId))[0]).toMatchObject({ cashSource: 'OUTSIDE_DRAWER', cashShiftId: null });
    await setMode('OPTIONAL');
  });

  it('el dueño sin turno reembolsa desde el cajón "sin caja": cashSource CASH_DRAWER y cashShiftId null', async () => {
    await closeAllShifts();
    await setMode('REQUIRED');
    const { orderId } = await createPosOrderService(ownerId, sale(), ownerCash);

    await refund(ownerId, orderId, 250, 'CASH_DRAWER', ownerCash);

    expect((await refundsOf(orderId))[0]).toMatchObject({ cashSource: 'CASH_DRAWER', cashShiftId: null });
    await setMode('OPTIONAL');
  });

  it('el turno que usa es el del que reembolsa: con dos turnos abiertos, cada uno el suyo', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const mine = await openShift(register1Id, employeeIds.cashier);
    const theirs = await openShift(register2Id, employeeIds.other, branch2Id);
    const { orderId } = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);

    await refund(employeeIds.other, orderId, 100, 'CASH_DRAWER', cashierCash);
    await refund(employeeIds.cashier, orderId, 100, 'CASH_DRAWER', cashierCash);

    const rows = await refundsOf(orderId);
    expect(rows.map((r) => r.cashShiftId).sort()).toEqual([mine.shiftId, theirs.shiftId].sort());
    expect(rows.find((r) => r.cashShiftId === theirs.shiftId)).toBeDefined();
  });

  it('un reembolso que supera lo cobrado se rechaza igual que antes, sin quedar nada con turno', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);

    expect(await errorOf(refund(employeeIds.cashier, orderId, 5000, 'CASH_DRAWER', cashierCash))).toBe(ORDER_ERROR_MESSAGES.REFUND_EXCEEDS_REFUNDABLE_BALANCE);

    expect(await refundsOf(orderId)).toHaveLength(0);
  });
});

describe('seña devuelta al cancelar', () => {
  it('desde la caja: la seña sale del turno del que cancela, y la orden queda cancelada', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, reservation(200), cashierCash);

    await cancelWithDeposit(employeeIds.cashier, orderId, { choice: 'REFUND', cashSource: 'CASH_DRAWER' }, cashierCash);

    const order = await orderOf(orderId);
    expect(order.lifecycleStatus).toBe('CANCELLED');
    const [row] = await refundsOf(orderId);
    expect(row).toMatchObject({ cashSource: 'CASH_DRAWER', cashShiftId: shift.shiftId, status: 'SUCCEEDED' });
    expect(row.amount.toNumber()).toBe(200);

    // The deposit left the drawer: collected 200 − refunded 200 = 0 expected
    const closed = await closeShift(shift.shiftId, 0);
    expect(closed.closingExpectedCash).toBe(0);
  });

  it('desde otro turno que el del cobro: sale del turno actual del que cancela', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const oldShift = await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, reservation(200), cashierCash);
    await closeShift(oldShift.shiftId, 200);
    const todaysShift = await openShift(register1Id, employeeIds.supervisor);

    await cancelWithDeposit(employeeIds.supervisor, orderId, { choice: 'REFUND', cashSource: 'CASH_DRAWER' }, supervisorCash);

    expect((await refundsOf(orderId))[0].cashShiftId).toBe(todaysShift.shiftId);
    expect(await adjustmentsOf(oldShift.shiftId)).toHaveLength(0);
  });

  it('fuera de la caja: sin turno, con cashSource OUTSIDE_DRAWER', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, reservation(200), cashierCash);

    await cancelWithDeposit(employeeIds.cashier, orderId, { choice: 'REFUND', cashSource: 'OUTSIDE_DRAWER' }, cashierCash);

    expect((await refundsOf(orderId))[0]).toMatchObject({ cashSource: 'OUTSIDE_DRAWER', cashShiftId: null });
    expect((await orderOf(orderId)).lifecycleStatus).toBe('CANCELLED');
  });

  it('sin cashSource: rechazado (REFUND_CASH_SOURCE_REQUIRED) y la orden sigue abierta, con su seña', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, reservation(200), cashierCash);

    expect(await errorOf(cancelWithDeposit(employeeIds.cashier, orderId, { choice: 'REFUND' }, cashierCash))).toBe(CASH_REGISTERS_ERROR_MESSAGES.REFUND_CASH_SOURCE_REQUIRED);

    const order = await orderOf(orderId);
    expect(order.lifecycleStatus).not.toBe('CANCELLED');
    expect(await refundsOf(orderId)).toHaveLength(0);
    expect((await paymentsOf(orderId))[0].status).toBe('CAPTURED');
  });

  it('desde la caja sin turno: el empleado se rechaza y la orden sigue abierta; el dueño cancela con la seña "sin caja"', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const first = await createPosOrderService(ownerId, reservation(200), ownerCash);
    const second = await createPosOrderService(ownerId, reservation(200), ownerCash);

    expect(await errorOf(cancelWithDeposit(employeeIds.cashier, first.orderId, { choice: 'REFUND', cashSource: 'CASH_DRAWER' }, cashierCash))).toBe(
      CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED_FOR_CASH,
    );
    expect((await orderOf(first.orderId)).lifecycleStatus).not.toBe('CANCELLED');
    expect(await refundsOf(first.orderId)).toHaveLength(0);

    await cancelWithDeposit(ownerId, second.orderId, { choice: 'REFUND', cashSource: 'CASH_DRAWER' }, ownerCash);
    expect((await refundsOf(second.orderId))[0]).toMatchObject({ cashSource: 'CASH_DRAWER', cashShiftId: null });
    expect((await orderOf(second.orderId)).lifecycleStatus).toBe('CANCELLED');
  });

  it('la seña que se queda: no hay reembolso ni medio, y la orden se cancela', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    const { orderId } = await createPosOrderService(employeeIds.cashier, reservation(200), cashierCash);

    await cancelWithDeposit(employeeIds.cashier, orderId, { choice: 'KEEP', reason: 'El cliente no vino' }, cashierCash);

    expect(await refundsOf(orderId)).toHaveLength(0);
    expect((await orderOf(orderId)).lifecycleStatus).toBe('CANCELLED');
    // The deposit stays in the drawer
    const closed = await closeShift(shift.shiftId, 200);
    expect(closed.closingExpectedCash).toBe(200);
  });
});

describe('anular un movimiento de un turno cerrado', () => {
  async function shiftWithMovements() {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    const expense = await createCashMovementService(
      { shiftId: shift.shiftId, storeId: STORE_ID, type: CashMovementType.EXPENSE, category: CashMovementCategory.STORE_EXPENSE, amount: 30, reason: 'Compra de insumos' },
      shiftActor(employeeIds.cashier),
    );
    const income = await createCashMovementService(
      { shiftId: shift.shiftId, storeId: STORE_ID, type: CashMovementType.INCOME, category: CashMovementCategory.CHANGE_FUND, amount: 100, reason: 'Ingreso de cambio' },
      shiftActor(employeeIds.cashier),
    );
    return { shift, expense, income };
  }

  it('el cajero del turno ya no puede (FORBIDDEN) y el movimiento sigue vigente', async () => {
    const { shift, expense } = await shiftWithMovements();
    await closeShift(shift.shiftId, 70);

    const error = await errorOf(voidCashMovementService({ movementId: expense.id, storeId: STORE_ID, shiftId: shift.shiftId, reason: 'Se cargó de más' }, shiftActor(employeeIds.cashier)));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect((await prisma.cashMovement.findUniqueOrThrow({ where: { id: expense.id } })).voidedAt).toBeNull();
    expect(await adjustmentsOf(shift.shiftId)).toHaveLength(0);
  });

  it('el supervisor anula un egreso: ajuste MOVEMENT_VOIDED +monto en efectivo, ligado al movimiento y con el motivo; el cierre no se reescribe', async () => {
    const { shift, expense } = await shiftWithMovements();
    await closeShift(shift.shiftId, 70);
    const closedBefore = await prisma.cashShift.findUniqueOrThrow({ where: { id: shift.shiftId } });

    await voidCashMovementService({ movementId: expense.id, storeId: STORE_ID, shiftId: shift.shiftId, reason: 'Se cargó de más' }, shiftActor(employeeIds.supervisor, true));

    const movement = await prisma.cashMovement.findUniqueOrThrow({ where: { id: expense.id } });
    expect(movement.voidedAt).not.toBeNull();
    expect(movement.voidedByUserId).toBe(employeeIds.supervisor);
    const adjustments = await adjustmentsOf(shift.shiftId);
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0]).toMatchObject({ kind: 'MOVEMENT_VOIDED', method: 'CASH', cashMovementId: expense.id, actorUserId: employeeIds.supervisor, reason: 'Se cargó de más' });
    expect(adjustments[0].amount.toNumber()).toBe(30);
    const closedAfter = await prisma.cashShift.findUniqueOrThrow({ where: { id: shift.shiftId } });
    expect(closedAfter.closingExpectedCash!.toNumber()).toBe(closedBefore.closingExpectedCash!.toNumber());
  });

  it('el supervisor anula un ingreso: el ajuste lleva el signo contrario, −monto', async () => {
    const { shift, income } = await shiftWithMovements();
    await closeShift(shift.shiftId, 70);

    await voidCashMovementService({ movementId: income.id, storeId: STORE_ID, shiftId: shift.shiftId, reason: 'Ingreso duplicado' }, shiftActor(employeeIds.supervisor, true));

    const adjustments = await adjustmentsOf(shift.shiftId);
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0].amount.toNumber()).toBe(-100);
  });

  it('anular dos veces el mismo movimiento: la segunda se rechaza (CASH_MOVEMENT_ALREADY_VOIDED) y queda un solo ajuste', async () => {
    const { shift, expense } = await shiftWithMovements();
    await closeShift(shift.shiftId, 70);
    const actor = shiftActor(employeeIds.supervisor, true);

    await voidCashMovementService({ movementId: expense.id, storeId: STORE_ID, shiftId: shift.shiftId, reason: 'Primera' }, actor);
    const error = await errorOf(voidCashMovementService({ movementId: expense.id, storeId: STORE_ID, shiftId: shift.shiftId, reason: 'Segunda' }, actor));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_ALREADY_VOIDED);
    expect(await adjustmentsOf(shift.shiftId)).toHaveLength(1);
  });

  it('el retiro del cierre no se anula, ni el supervisor (se corrige con una corrección de conteo)', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    await createPosOrderService(employeeIds.cashier, sale(), cashierCash);
    await closeCashShiftService(
      { shiftId: shift.shiftId, storeId: STORE_ID, registerId: register1Id, countedCash: 1000, withdrawal: 400 },
      shiftActor(employeeIds.supervisor, true),
    );
    const withdrawal = await prisma.cashMovement.findFirstOrThrow({ where: { shiftId: shift.shiftId, category: CashMovementCategory.CLOSING_WITHDRAWAL } });

    const error = await errorOf(voidCashMovementService({ movementId: withdrawal.id, storeId: STORE_ID, shiftId: shift.shiftId, reason: 'Error' }, shiftActor(employeeIds.supervisor, true)));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_NOT_VOIDABLE);
    expect(await adjustmentsOf(shift.shiftId)).toHaveLength(0);
  });

  it('turno abierto: el cajero del turno anula sin ajuste; otro cajero (sin supervisar) queda rechazado', async () => {
    const { shift, expense, income } = await shiftWithMovements();

    expect(
      await errorOf(voidCashMovementService({ movementId: expense.id, storeId: STORE_ID, shiftId: shift.shiftId, reason: 'Error' }, shiftActor(employeeIds.other))),
    ).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);

    await voidCashMovementService({ movementId: income.id, storeId: STORE_ID, shiftId: shift.shiftId, reason: 'Error' }, shiftActor(employeeIds.cashier));

    expect((await prisma.cashMovement.findUniqueOrThrow({ where: { id: income.id } })).voidedAt).not.toBeNull();
    expect((await prisma.cashMovement.findUniqueOrThrow({ where: { id: expense.id } })).voidedAt).toBeNull();
    expect(await adjustmentsOf(shift.shiftId)).toHaveLength(0);
  });
});

describe('anular un movimiento: permiso "Registrar movimientos" (etapa 10, hallazgo 1 de stage-10-code-review-1)', () => {
  /** A cashier's actor as the action builds it, with or without "Registrar movimientos". */
  const actorOf = (userId: string, { supervisor = false, canRecordMovements = true } = {}): CashShiftActor => ({
    userId,
    isOwner: false,
    canOperate: true,
    canRecordMovements,
    isSupervisor: supervisor,
  });

  async function openShiftWith(count: number) {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    const movements = [];
    for (let index = 0; index < count; index += 1) {
      movements.push(
        await createCashMovementService(
          { shiftId: shift.shiftId, storeId: STORE_ID, type: CashMovementType.INCOME, category: CashMovementCategory.CHANGE_FUND, amount: 100 + index, reason: `Ingreso ${index}` },
          // Loaded by the supervisor: what a cashier without the permission must not be able to undo
          actorOf(employeeIds.supervisor, { supervisor: true }),
        ),
      );
    }
    return { shift, movements };
  }

  const voidedAt = async (movementId: string) => (await prisma.cashMovement.findUniqueOrThrow({ where: { id: movementId } })).voidedAt;

  it('turno abierto, el cajero del turno sin el permiso: FORBIDDEN y no se escribe nada', async () => {
    const { shift, movements } = await openShiftWith(1);

    const error = await errorOf(
      voidCashMovementService({ movementId: movements[0].id, storeId: STORE_ID, shiftId: shift.shiftId, reason: 'Error' }, actorOf(employeeIds.cashier, { canRecordMovements: false })),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect(await voidedAt(movements[0].id)).toBeNull();
    expect(await adjustmentsOf(shift.shiftId)).toHaveLength(0);
  });

  it('turno abierto: el cajero con el permiso, el dueño y un supervisor sin el permiso anulan, sin ajustes', async () => {
    const { shift, movements } = await openShiftWith(3);
    const voiders: CashShiftActor[] = [
      actorOf(employeeIds.cashier),
      { userId: ownerId, ...ownerCash },
      actorOf(employeeIds.supervisor, { supervisor: true, canRecordMovements: false }),
    ];

    for (const [index, actor] of voiders.entries()) {
      const error = await errorOf(
        voidCashMovementService({ movementId: movements[index].id, storeId: STORE_ID, shiftId: shift.shiftId, reason: 'Error' }, actor),
      );
      expect(error).toBeNull();
      const row = await prisma.cashMovement.findUniqueOrThrow({ where: { id: movements[index].id } });
      expect(row.voidedAt).not.toBeNull();
      expect(row.voidedByUserId).toBe(actor.userId);
    }
    expect(await adjustmentsOf(shift.shiftId)).toHaveLength(0);
  });

  it('turno abierto, otro cajero con el permiso que no supervisa: FORBIDDEN', async () => {
    const { shift, movements } = await openShiftWith(1);

    const error = await errorOf(
      voidCashMovementService({ movementId: movements[0].id, storeId: STORE_ID, shiftId: shift.shiftId, reason: 'Error' }, actorOf(employeeIds.other)),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect(await voidedAt(movements[0].id)).toBeNull();
  });

  it('turno cerrado: un supervisor sin el permiso anula con ajuste MOVEMENT_VOIDED; el cajero del turno (con el permiso) no', async () => {
    const { shift, movements } = await openShiftWith(2);
    await closeShift(shift.shiftId, 201);

    const cashierError = await errorOf(
      voidCashMovementService({ movementId: movements[0].id, storeId: STORE_ID, shiftId: shift.shiftId, reason: 'Error' }, actorOf(employeeIds.cashier)),
    );
    expect(cashierError).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect(await voidedAt(movements[0].id)).toBeNull();

    const supervisorError = await errorOf(
      voidCashMovementService(
        { movementId: movements[1].id, storeId: STORE_ID, shiftId: shift.shiftId, reason: 'Cambio duplicado' },
        actorOf(employeeIds.supervisor, { supervisor: true, canRecordMovements: false }),
      ),
    );
    expect(supervisorError).toBeNull();
    expect(await voidedAt(movements[1].id)).not.toBeNull();
    const adjustments = await adjustmentsOf(shift.shiftId);
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0]).toMatchObject({ kind: 'MOVEMENT_VOIDED', method: 'CASH', cashMovementId: movements[1].id, actorUserId: employeeIds.supervisor });
    // Voiding an income lowers the expected: the opposite sign
    expect(adjustments[0].amount.toNumber()).toBe(-101);
  });
});

describe('"Sin cajas" y tienda fuera de la bandera: todo como antes', () => {
  it('"Sin cajas" en la tienda con la bandera: cambiar, anular, reembolsar y cancelar con seña funcionan sin turno ni cashSource ni ajustes', async () => {
    await closeAllShifts();
    await setMode('DISABLED');
    const paid = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);
    const deposit = await createPosOrderService(employeeIds.cashier, reservation(200), cashierCash);
    const toCancel = await createPosOrderService(employeeIds.cashier, reservation(200), cashierCash);
    const [paidPayment] = await paymentsOf(paid.orderId);
    const [depositPayment] = await paymentsOf(deposit.orderId);
    expect(paidPayment.cashShiftId).toBeNull();

    await change(employeeIds.cashier, paid.orderId, paidPayment.id, cashierCash);
    await voidPayment(employeeIds.cashier, deposit.orderId, depositPayment.id, cashierCash);
    // The client sends a source anyway: ignored
    await refund(employeeIds.cashier, paid.orderId, 100, 'CASH_DRAWER', cashierCash);
    await cancelWithDeposit(employeeIds.cashier, toCancel.orderId, { choice: 'REFUND', cashSource: 'OUTSIDE_DRAWER' }, cashierCash);

    expect((await paymentsOf(paid.orderId)).map((p) => [p.method, p.status])).toEqual([['CASH', 'CANCELLED'], ['CARD', 'CAPTURED']]);
    expect((await paymentsOf(deposit.orderId))[0].status).toBe('CANCELLED');
    for (const orderId of [paid.orderId, toCancel.orderId]) {
      for (const row of await refundsOf(orderId)) expect(row).toMatchObject({ cashSource: null, cashShiftId: null });
    }
    expect((await orderOf(toCancel.orderId)).lifecycleStatus).toBe('CANCELLED');
    expect(await prisma.cashShiftAdjustment.count({ where: { orderId: { in: [paid.orderId, deposit.orderId, toCancel.orderId] } } })).toBe(0);
    await setMode('OPTIONAL');
  });

  it('"Sin cajas" con un reembolso sin cashSource: no se exige', async () => {
    await closeAllShifts();
    await setMode('DISABLED');
    const { orderId } = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);

    expect(await errorOf(refund(employeeIds.cashier, orderId, 100, null, cashierCash))).toBeNull();

    expect((await refundsOf(orderId))[0]).toMatchObject({ cashSource: null, cashShiftId: null });
    await setMode('OPTIONAL');
  });

  it('tienda fuera de la bandera con la fila en REQUIRED: cambiar, anular, reembolsar y cancelar con seña como siempre', async () => {
    const outsideSale = (overrides: Partial<PosOrderInput> = {}): PosOrderInput => ({
      storeId: outsideStoreId,
      branchId: outsideBranchId,
      items: [{ variantId: outsideVariantId, productId: outsideProductId, quantity: 1, price: 1000 }],
      payments: [{ method: 'CASH', amount: 1000 }],
      ...overrides,
    });
    const paid = await createPosOrderService(employeeIds.cashier, outsideSale(), cashierCash);
    const deposit = await createPosOrderService(employeeIds.cashier, outsideSale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 200 }] }), cashierCash);
    const toCancel = await createPosOrderService(employeeIds.cashier, outsideSale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 200 }] }), cashierCash);
    const [paidPayment] = await paymentsOf(paid.orderId);
    const [depositPayment] = await paymentsOf(deposit.orderId);

    await changeOrderPaymentMethodService(employeeIds.cashier, outsideStoreId, { orderId: paid.orderId, paymentId: paidPayment.id, newMethod: 'CARD', cashActor: cashierCash });
    await voidOrderPaymentService(employeeIds.cashier, outsideStoreId, { orderId: deposit.orderId, paymentId: depositPayment.id, cashActor: cashierCash });
    await createOrderRefundService({ orderId: paid.orderId, amount: new Prisma.Decimal(100), reason: 'x', actorUserId: employeeIds.cashier, cashActor: cashierCash });
    await cancelOrderService({
      orderId: toCancel.orderId,
      cancelledByUserId: employeeIds.cashier,
      stockReturnMode: 'NONE',
      depositDecision: { choice: 'REFUND' },
      cashActor: cashierCash,
    });

    expect((await paymentsOf(paid.orderId)).map((p) => [p.method, p.status, p.cashShiftId])).toEqual([['CASH', 'CANCELLED', null], ['CARD', 'CAPTURED', null]]);
    expect((await paymentsOf(deposit.orderId))[0].status).toBe('CANCELLED');
    for (const orderId of [paid.orderId, toCancel.orderId]) {
      const rows = await refundsOf(orderId);
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) expect(row).toMatchObject({ cashSource: null, cashShiftId: null });
    }
    expect((await orderOf(toCancel.orderId)).lifecycleStatus).toBe('CANCELLED');
  });

  it('un pago "sin caja" (cobrado sin turno) en una tienda con cajas: se cambia y se anula como antes, sin ajuste, por cualquiera con permiso', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const paid = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);
    const deposit = await createPosOrderService(employeeIds.cashier, reservation(200), cashierCash);
    const [paidPayment] = await paymentsOf(paid.orderId);
    const [depositPayment] = await paymentsOf(deposit.orderId);
    expect(paidPayment.cashShiftId).toBeNull();
    expect(depositPayment.cashShiftId).toBeNull();

    await change(employeeIds.other, paid.orderId, paidPayment.id, cashierCash);
    await voidPayment(employeeIds.other, deposit.orderId, depositPayment.id, cashierCash);

    expect((await paymentsOf(paid.orderId)).map((p) => [p.method, p.status, p.cashShiftId])).toEqual([['CASH', 'CANCELLED', null], ['CARD', 'CAPTURED', null]]);
    expect((await paymentsOf(deposit.orderId))[0].status).toBe('CANCELLED');
  });
});

describe('carrera: cambiar el método de un pago y cerrar su turno a la vez', () => {
  it('cinco rondas: nunca un error de Postgres; el cambio entra antes del cierre (sin ajuste, el cierre cuenta la tarjeta) o después (dos ajustes, el cierre cuenta el efectivo)', async () => {
    await setMode('OPTIONAL');

    for (let round = 0; round < 5; round++) {
      await closeAllShifts();
      const shift = await openShift(register1Id, employeeIds.cashier);
      const { orderId } = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);
      const [original] = await paymentsOf(orderId);

      const [changeResult, closeResult] = await Promise.allSettled([
        change(employeeIds.supervisor, orderId, original.id, supervisorCash, 'carrera'),
        closeCashShiftService(
          { shiftId: shift.shiftId, storeId: STORE_ID, registerId: register1Id, countedCash: 1000, differenceReason: 'carrera', withdrawal: 0 },
          shiftActor(employeeIds.supervisor, true),
        ),
      ]);

      const changeOutcome = changeResult.status === 'fulfilled' ? 'ok' : (changeResult.reason as Error).message;
      const closeOutcome = closeResult.status === 'fulfilled' ? 'ok' : (closeResult.reason as Error).message;
      expect({ round, changeOutcome, closeOutcome }).toEqual({ round, changeOutcome: 'ok', closeOutcome: 'ok' });

      const payments = await paymentsOf(orderId);
      expect({ round, captured: payments.filter((p) => p.status === 'CAPTURED').map((p) => [p.method, p.cashShiftId]) }).toEqual({
        round,
        captured: [['CARD', shift.shiftId]],
      });
      const closed = await prisma.cashShift.findUniqueOrThrow({ where: { id: shift.shiftId } });
      const adjustments = await adjustmentsOf(shift.shiftId);
      if (adjustments.length === 0) {
        // The change committed first: the close already saw the card
        expect({ round, expected: closed.closingExpectedCash!.toNumber() }).toEqual({ round, expected: 0 });
      } else {
        // The close committed first with the cash; the change came after as an adjustment
        expect({ round, expected: closed.closingExpectedCash!.toNumber(), adjustments: adjustments.length }).toEqual({ round, expected: 1000, adjustments: 2 });
      }
    }
  });
});
