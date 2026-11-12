/**
 * Venta del POS y cobro posterior con turno — DB tests (spec §4.0, §4.9, §5.1
 * filas 1 a 6; tasks.md etapa 7)
 *
 * - Venta en línea: turno abierto del cajero (vinculado), `REQUIRED` sin turno
 *   (empleado rechazado, dueño "sin caja"), otra sucursal rechazada,
 *   `CASH_SHIFT_CHANGED` (id viejo, turno cerrado mientras tanto).
 * - Venta sin conexión: turno cerrado (pago vinculado con `paidAt` de la venta
 *   + ajuste `LATE_OFFLINE_SALE` por método con el mismo `groupId`), turno
 *   abierto de otra sucursal (vinculado, sin aviso), turno desconocido o ajeno
 *   (sin caja + aviso), sin turno en `REQUIRED` (aviso para el empleado).
 * - Cobro posterior: efectivo sin turno (`REQUIRED` empleado rechazado, dueño
 *   y `OPTIONAL` "sin caja"), tarjeta siempre permitida, con turno vinculado.
 * - "Sin cajas" y tienda fuera de la bandera: nada cambia salvo `paidAt` sin
 *   conexión.
 * - Carrera venta ↔ cierre del mismo turno: sin error de Postgres, el cobro se
 *   cuenta en el esperado o la venta se rechaza con `CASH_SHIFT_CHANGED`.
 *
 * Crea y borra filas reales: corre solo con `bun run test:db`
 * (agent-os/test-database.md). Una sola tienda de "vista previa" (la bandera) y
 * otra común para el caso fuera de la bandera, las dos del mismo dueño; todo se
 * limpia filtrando por dueño o por tienda.
 */

import { AccountType, type CashRegisterMode } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { closeCashShiftService } from '@/features/cash-registers/services/close-cash-shift.service';
import { openCashShiftService } from '@/features/cash-registers/services/open-cash-shift.service';
import type { CashActorContext, CashShiftActor } from '@/features/cash-registers/types/cash-registers.types';
import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service';
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service';
import type { PosOrderInput } from '@/features/sales/types';
import { prisma } from '@/lib/prisma';

setDefaultTimeout(120000);

const OWNER_EMAIL = 'sale-to-shift-owner@test.com';
const EMPLOYEE_EMAILS = {
  cashier: 'sale-to-shift-cashier@test.com',
  other: 'sale-to-shift-other@test.com',
  supervisor: 'sale-to-shift-supervisor@test.com',
} as const;
type EmployeeKey = keyof typeof EMPLOYEE_EMAILS;

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
// Store outside the release flag: `getStoreCashSettingsData` forces DISABLED for it
const OUTSIDE_STORE_SUBDOMAIN = 'sale-to-shift-outside-test-store';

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
const ownerCash: CashActorContext = { isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true };

function shiftActor(userId: string, supervisor = false): CashShiftActor {
  return { userId, isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: supervisor };
}

async function cleanup() {
  const orderWhere = { order: { store: { owner: { email: OWNER_EMAIL } } } };
  const storeWhere = { store: { owner: { email: OWNER_EMAIL } } };
  await prisma.orderEvent.deleteMany({ where: orderWhere });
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
  return openCashShiftService({ storeId: STORE_ID, branchId: onBranchId, registerId, countedCash: 0 }, { userId, isOwner: false });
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

function offlineSale(queuedAt: Date, overrides: Partial<PosOrderInput> = {}): PosOrderInput {
  return sale({ offlineQueuedAt: queuedAt.toISOString(), clientReferenceId: crypto.randomUUID(), ...overrides });
}

async function paymentsOf(orderId: string) {
  return prisma.orderPayment.findMany({ where: { orderId }, orderBy: { createdAt: 'asc' } });
}

async function offlineWarningCodes(orderId: string) {
  const created = await prisma.orderEvent.findFirst({ where: { orderId, type: 'CREATED' } });
  const metadata = created?.metadata as { offline?: { warnings?: Array<{ code: string }> } } | null;
  return (metadata?.offline?.warnings ?? []).map((warning) => warning.code);
}

async function orderCount(storeId = STORE_ID) {
  return prisma.order.count({ where: { storeId } });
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

beforeAll(async () => {
  await cleanup();

  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'saletoshiftowner', supabaseId: 'sale-to-shift-owner' } });
  ownerId = owner.id;
  await prisma.subscription.create({ data: { userId: owner.id, accountType: AccountType.ENTERPRISE } });

  const store = await prisma.store.create({
    data: { id: STORE_ID, name: 'Sale To Shift Store', subdomain: 'sale-to-shift-test-store', ownerId: owner.id },
  });
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } });
  const branch2 = await prisma.branch.create({ data: { name: 'Second', storeId: store.id } });
  branchId = branch.id;
  branch2Id = branch2.id;
  await prisma.branchPaymentMethod.createMany({
    data: [
      { branchId: branch.id, method: 'CASH' },
      { branchId: branch.id, method: 'CARD' },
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
    const user = await prisma.user.create({ data: { email: EMPLOYEE_EMAILS[key], username: `saletoshift${key}`, supabaseId: `sale-to-shift-${key}` } });
    employeeIds[key] = user.id;
  }
  await prisma.storeEmployee.createMany({
    data: [
      { storeId: store.id, userId: employeeIds.cashier, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true, can_create_orders: true, can_update_orders: true },
      { storeId: store.id, userId: employeeIds.other, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true, can_create_orders: true, can_update_orders: true },
      { storeId: store.id, userId: employeeIds.supervisor, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true, can_supervise_cash_registers: true },
    ],
  });

  const product = await prisma.product.create({ data: { name: 'Remera', slug: 'remera-sale-to-shift', storeId: store.id, status: 'ACTIVE', trackInventory: false } });
  const variant = await prisma.productVariant.create({ data: { sku: 'SALE-TO-SHIFT-REMERA', price: 1000, productId: product.id, storeId: store.id } });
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
  const outsideProduct = await prisma.product.create({ data: { name: 'Gorra', slug: 'gorra-sale-to-shift', storeId: outside.id, status: 'ACTIVE', trackInventory: false } });
  const outsideVariant = await prisma.productVariant.create({ data: { sku: 'SALE-TO-SHIFT-GORRA', price: 1000, productId: outsideProduct.id, storeId: outside.id } });
  outsideStoreId = outside.id;
  outsideBranchId = outsideBranch.id;
  outsideProductId = outsideProduct.id;
  outsideVariantId = outsideVariant.id;
});

afterAll(async () => {
  await cleanup();
});

describe('venta en línea con el turno del cajero', () => {
  it('con turno abierto: el pago queda vinculado al turno y fechado ahora; no hay ajuste', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);

    const before = Date.now();
    const result = await createPosOrderService(employeeIds.cashier, sale({ cashShiftId: shift.shiftId }), cashierCash);

    const [payment] = await paymentsOf(result.orderId);
    expect(payment).toMatchObject({ method: 'CASH', status: 'CAPTURED', cashShiftId: shift.shiftId });
    expect(payment.paidAt!.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(payment.paidAt!.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
    expect(await prisma.cashShiftAdjustment.count({ where: { shiftId: shift.shiftId } })).toBe(0);
  });

  it('una venta con dos métodos: los dos pagos van al mismo turno', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);

    const result = await createPosOrderService(employeeIds.cashier, sale({ payments: [{ method: 'CASH', amount: 400 }, { method: 'CARD', amount: 600 }] }), cashierCash);

    const payments = await paymentsOf(result.orderId);
    expect(payments).toHaveLength(2);
    expect(payments.every((p) => p.cashShiftId === shift.shiftId)).toBe(true);
  });

  it('"Pagar después" y reserva con seña también quedan en el turno (solo los pagos)', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);

    const unpaid = await createPosOrderService(employeeIds.cashier, sale({ checkoutMode: 'UNPAID', payments: [] }), cashierCash);
    const reserved = await createPosOrderService(employeeIds.cashier, sale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 200 }] }), cashierCash);

    expect(await paymentsOf(unpaid.orderId)).toHaveLength(0);
    const [deposit] = await paymentsOf(reserved.orderId);
    expect(deposit.cashShiftId).toBe(shift.shiftId);
  });

  it('OPTIONAL sin turno: vende "sin caja"', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');

    const result = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);

    const [payment] = await paymentsOf(result.orderId);
    expect(payment.cashShiftId).toBeNull();
  });
});

describe('venta en REQUIRED sin turno', () => {
  it('el empleado queda rechazado (SHIFT_REQUIRED) y no se crea nada, ni con tarjeta ni "Pagar después"', async () => {
    await closeAllShifts();
    await setMode('REQUIRED');
    const before = await orderCount();

    for (const input of [sale(), sale({ payments: [{ method: 'CARD', amount: 1000 }] }), sale({ checkoutMode: 'UNPAID', payments: [] })]) {
      expect(await errorOf(createPosOrderService(employeeIds.cashier, input, cashierCash))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED);
    }

    expect(await orderCount()).toBe(before);
  });

  it('el dueño vende "sin caja"', async () => {
    await closeAllShifts();
    await setMode('REQUIRED');

    const result = await createPosOrderService(ownerId, sale(), ownerCash);

    const [payment] = await paymentsOf(result.orderId);
    expect(payment.cashShiftId).toBeNull();
  });
});

describe('venta en otra sucursal que la del turno', () => {
  it('queda rechazada (SHIFT_OTHER_BRANCH), también para el dueño, y no se crea nada', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    await openShift(register1Id, employeeIds.cashier);
    const before = await orderCount();

    expect(await errorOf(createPosOrderService(employeeIds.cashier, sale({ branchId: branch2Id }), cashierCash))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_OTHER_BRANCH);

    expect(await orderCount()).toBe(before);

    // The owner with a shift of their own at branch 1 selling from branch 2
    await closeAllShifts();
    await prisma.cashShift.create({
      data: {
        storeId: STORE_ID,
        branchId,
        registerId: register1Id,
        openedByUserId: ownerId,
        openingExpectedCash: 0,
        openingCountedCash: 0,
      },
    });
    expect(await errorOf(createPosOrderService(ownerId, sale({ branchId: branch2Id }), ownerCash))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_OTHER_BRANCH);
    expect(await orderCount()).toBe(before);
  });
});

describe('CASH_SHIFT_CHANGED', () => {
  it('la pantalla trae un id que no es el turno abierto: rechazada y no se crea nada', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    await openShift(register1Id, employeeIds.cashier);
    const before = await orderCount();

    expect(await errorOf(createPosOrderService(employeeIds.cashier, sale({ cashShiftId: 'a-stale-shift-id' }), cashierCash))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CHANGED);

    expect(await orderCount()).toBe(before);
  });

  it('el turno se cerró entre la pantalla y el envío (OPTIONAL): CASH_SHIFT_CHANGED; con null, vende "sin caja"', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    await closeCashShiftService(
      { shiftId: shift.shiftId, storeId: STORE_ID, registerId: register1Id, countedCash: 0, differenceReason: 'prueba', withdrawal: 0 },
      shiftActor(employeeIds.supervisor, true),
    );
    const before = await orderCount();

    expect(await errorOf(createPosOrderService(employeeIds.cashier, sale({ cashShiftId: shift.shiftId }), cashierCash))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CHANGED);
    expect(await orderCount()).toBe(before);

    const result = await createPosOrderService(employeeIds.cashier, sale({ cashShiftId: null }), cashierCash);
    expect((await paymentsOf(result.orderId))[0].cashShiftId).toBeNull();
  });
});

describe('venta sin conexión', () => {
  it('a un turno ya cerrado: pago vinculado con la hora de la venta, y un ajuste por método (mismo groupId); el cierre no se reescribe', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    await closeCashShiftService(
      { shiftId: shift.shiftId, storeId: STORE_ID, registerId: register1Id, countedCash: 0, differenceReason: 'prueba', withdrawal: 0 },
      shiftActor(employeeIds.supervisor, true),
    );
    const closedBefore = await prisma.cashShift.findUniqueOrThrow({ where: { id: shift.shiftId } });
    const queuedAt = new Date(Date.now() - 2 * 60 * 60 * 1000);

    const result = await createPosOrderService(
      employeeIds.cashier,
      offlineSale(queuedAt, { cashShiftId: shift.shiftId, payments: [{ method: 'CASH', amount: 400 }, { method: 'CARD', amount: 600 }] }),
      cashierCash,
    );

    const payments = await paymentsOf(result.orderId);
    expect(payments).toHaveLength(2);
    for (const payment of payments) {
      expect(payment.cashShiftId).toBe(shift.shiftId);
      expect(payment.paidAt!.getTime()).toBe(queuedAt.getTime());
    }
    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } });
    expect(order.placedAt!.getTime()).toBe(queuedAt.getTime());

    const adjustments = await prisma.cashShiftAdjustment.findMany({ where: { shiftId: shift.shiftId } });
    expect(adjustments.map((a) => [a.method, a.amount.toNumber(), a.kind]).sort((a, b) => String(a[0]).localeCompare(String(b[0])))).toEqual([
      ['CARD', 600, 'LATE_OFFLINE_SALE'],
      ['CASH', 400, 'LATE_OFFLINE_SALE'],
    ]);
    expect(new Set(adjustments.map((a) => a.groupId)).size).toBe(1);
    expect(adjustments.every((a) => a.orderId === result.orderId && a.actorUserId === employeeIds.cashier)).toBe(true);

    const closedAfter = await prisma.cashShift.findUniqueOrThrow({ where: { id: shift.shiftId } });
    expect(closedAfter.closingExpectedCash!.toNumber()).toBe(closedBefore.closingExpectedCash!.toNumber());
    expect(closedAfter.closedAt!.getTime()).toBe(closedBefore.closedAt!.getTime());
    expect(await offlineWarningCodes(result.orderId)).not.toContain('CASH_SHIFT_UNKNOWN');
  });

  it('a un turno cerrado, efectivo con vuelto: el ajuste es lo cobrado (sin el vuelto)', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    await closeCashShiftService(
      { shiftId: shift.shiftId, storeId: STORE_ID, registerId: register1Id, countedCash: 0, differenceReason: 'prueba', withdrawal: 0 },
      shiftActor(employeeIds.supervisor, true),
    );

    const result = await createPosOrderService(
      employeeIds.cashier,
      offlineSale(new Date(Date.now() - 60 * 60 * 1000), { cashShiftId: shift.shiftId, payments: [{ method: 'CASH', amount: 1500 }] }),
      cashierCash,
    );

    const [payment] = await paymentsOf(result.orderId);
    const [adjustment] = await prisma.cashShiftAdjustment.findMany({ where: { shiftId: shift.shiftId } });
    expect(payment.amount.toNumber()).toBe(1000);
    expect(adjustment.amount.toNumber()).toBe(payment.amount.toNumber());
  });

  it('el mismo envío dos veces (reintento): una sola venta y un solo ajuste', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    await closeCashShiftService(
      { shiftId: shift.shiftId, storeId: STORE_ID, registerId: register1Id, countedCash: 0, differenceReason: 'prueba', withdrawal: 0 },
      shiftActor(employeeIds.supervisor, true),
    );
    const input = offlineSale(new Date(Date.now() - 60 * 60 * 1000), { cashShiftId: shift.shiftId });

    const first = await createPosOrderService(employeeIds.cashier, input, cashierCash);
    const second = await createPosOrderService(employeeIds.cashier, input, cashierCash);

    expect(second.orderId).toBe(first.orderId);
    expect(await prisma.cashShiftAdjustment.count({ where: { shiftId: shift.shiftId } })).toBe(1);
    expect(await paymentsOf(first.orderId)).toHaveLength(1);
  });

  it('a un turno todavía abierto: vinculado con la hora de la venta, sin ajuste', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    const queuedAt = new Date(Date.now() - 30 * 60 * 1000);

    const result = await createPosOrderService(employeeIds.cashier, offlineSale(queuedAt, { cashShiftId: shift.shiftId }), cashierCash);

    const [payment] = await paymentsOf(result.orderId);
    expect(payment.cashShiftId).toBe(shift.shiftId);
    expect(payment.paidAt!.getTime()).toBe(queuedAt.getTime());
    expect(await prisma.cashShiftAdjustment.count({ where: { shiftId: shift.shiftId } })).toBe(0);
  });

  it('a un turno abierto en otra sucursal (la plata entró en ese cajón): vinculado, sin rechazo ni aviso', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register2Id, employeeIds.cashier, branch2Id);

    const result = await createPosOrderService(employeeIds.cashier, offlineSale(new Date(Date.now() - 60 * 60 * 1000), { cashShiftId: shift.shiftId }), cashierCash);

    expect((await paymentsOf(result.orderId))[0].cashShiftId).toBe(shift.shiftId);
    expect(await offlineWarningCodes(result.orderId)).not.toContain('CASH_SHIFT_UNKNOWN');
  });

  it('turno desconocido: la venta se guarda "sin caja" con el aviso CASH_SHIFT_UNKNOWN', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');

    const result = await createPosOrderService(employeeIds.cashier, offlineSale(new Date(Date.now() - 60 * 60 * 1000), { cashShiftId: 'a-shift-the-server-never-saw' }), cashierCash);

    expect((await paymentsOf(result.orderId))[0].cashShiftId).toBeNull();
    expect(await offlineWarningCodes(result.orderId)).toContain('CASH_SHIFT_UNKNOWN');
  });

  it('turno de otra persona: "sin caja" + CASH_SHIFT_UNKNOWN, el turno ajeno no recibe nada', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.other);

    const result = await createPosOrderService(employeeIds.cashier, offlineSale(new Date(Date.now() - 60 * 60 * 1000), { cashShiftId: shift.shiftId }), cashierCash);

    expect((await paymentsOf(result.orderId))[0].cashShiftId).toBeNull();
    expect(await offlineWarningCodes(result.orderId)).toContain('CASH_SHIFT_UNKNOWN');
    expect(await prisma.orderPayment.count({ where: { cashShiftId: shift.shiftId } })).toBe(0);
  });

  it('sin turno en REQUIRED: el empleado queda "sin caja" con CASH_SHIFT_MISSING (no se rechaza); el dueño, sin aviso', async () => {
    await closeAllShifts();
    await setMode('REQUIRED');

    const byEmployee = await createPosOrderService(employeeIds.cashier, offlineSale(new Date(Date.now() - 60 * 60 * 1000), { cashShiftId: null }), cashierCash);
    const byOwner = await createPosOrderService(ownerId, offlineSale(new Date(Date.now() - 60 * 60 * 1000), { cashShiftId: null }), ownerCash);

    expect((await paymentsOf(byEmployee.orderId))[0].cashShiftId).toBeNull();
    expect(await offlineWarningCodes(byEmployee.orderId)).toContain('CASH_SHIFT_MISSING');
    expect((await paymentsOf(byOwner.orderId))[0].cashShiftId).toBeNull();
    expect(await offlineWarningCodes(byOwner.orderId)).not.toContain('CASH_SHIFT_MISSING');
  });
});

describe('cobro posterior ("Registrar pago")', () => {
  async function unpaidOrder(by: string, actor: CashActorContext) {
    return createPosOrderService(by, sale({ checkoutMode: 'UNPAID', payments: [] }), actor);
  }

  it('REQUIRED sin turno, efectivo: el empleado queda rechazado y no se escribe nada', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const order = await unpaidOrder(ownerId, ownerCash);
    await setMode('REQUIRED');

    const error = await errorOf(addOrderPaymentService(employeeIds.cashier, STORE_ID, { orderId: order.orderId, payments: [{ method: 'CASH', amount: 1000 }], cashActor: cashierCash }));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED_FOR_CASH);
    expect(await paymentsOf(order.orderId)).toHaveLength(0);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.orderId } })).paymentStatus).toBe('UNPAID');
  });

  it('REQUIRED sin turno, tarjeta: se permite, "sin caja"', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const order = await unpaidOrder(ownerId, ownerCash);
    await setMode('REQUIRED');

    const result = await addOrderPaymentService(employeeIds.cashier, STORE_ID, { orderId: order.orderId, payments: [{ method: 'CARD', amount: 1000 }], cashActor: cashierCash });

    expect(result.paymentStatus).toBe('PAID');
    expect((await paymentsOf(order.orderId))[0].cashShiftId).toBeNull();
  });

  it('REQUIRED sin turno, efectivo, dueño: "sin caja"', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const order = await unpaidOrder(ownerId, ownerCash);
    await setMode('REQUIRED');

    await addOrderPaymentService(ownerId, STORE_ID, { orderId: order.orderId, payments: [{ method: 'CASH', amount: 1000 }], cashActor: ownerCash });

    expect((await paymentsOf(order.orderId))[0].cashShiftId).toBeNull();
  });

  it('OPTIONAL sin turno, efectivo, empleado: "sin caja" (P3 b)', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const order = await unpaidOrder(ownerId, ownerCash);

    await addOrderPaymentService(employeeIds.cashier, STORE_ID, { orderId: order.orderId, payments: [{ method: 'CASH', amount: 1000 }], cashActor: cashierCash });

    expect((await paymentsOf(order.orderId))[0].cashShiftId).toBeNull();
  });

  it('con turno abierto del que cobra: el pago va a su turno, en cualquier sucursal, fechado ahora', async () => {
    await closeAllShifts();
    await setMode('REQUIRED');
    const shift = await openShift(register2Id, employeeIds.cashier, branch2Id);
    const order = await unpaidOrder(ownerId, ownerCash); // branch 1 order, shift of branch 2

    await addOrderPaymentService(employeeIds.cashier, STORE_ID, { orderId: order.orderId, payments: [{ method: 'CASH', amount: 1000 }], cashActor: cashierCash });

    const [payment] = await paymentsOf(order.orderId);
    expect(payment.cashShiftId).toBe(shift.shiftId);
    expect(Math.abs(payment.paidAt!.getTime() - Date.now())).toBeLessThan(60_000);
  });

  it('sin actor de caja (quien llama no lo pasa): "sin caja" aunque haya turno', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    await openShift(register1Id, employeeIds.cashier);
    const order = await unpaidOrder(ownerId, ownerCash);

    await addOrderPaymentService(employeeIds.cashier, STORE_ID, { orderId: order.orderId, payments: [{ method: 'CASH', amount: 1000 }] });

    expect((await paymentsOf(order.orderId))[0].cashShiftId).toBeNull();
  });
});

describe('"Sin cajas" y tienda fuera de la bandera: nada cambia salvo paidAt sin conexión', () => {
  it('"Sin cajas" en la tienda con la bandera: venta y cobro sin turno, sin ajuste, aunque el cajero tenga un turno abierto', async () => {
    await closeAllShifts();
    await setMode('OPTIONAL');
    const shift = await openShift(register1Id, employeeIds.cashier);
    await setMode('DISABLED');

    const paid = await createPosOrderService(employeeIds.cashier, sale({ cashShiftId: shift.shiftId }), cashierCash);
    const unpaid = await createPosOrderService(employeeIds.cashier, sale({ checkoutMode: 'UNPAID', payments: [] }), cashierCash);
    await addOrderPaymentService(employeeIds.cashier, STORE_ID, { orderId: unpaid.orderId, payments: [{ method: 'CASH', amount: 1000 }], cashActor: cashierCash });

    expect((await paymentsOf(paid.orderId))[0].cashShiftId).toBeNull();
    expect((await paymentsOf(unpaid.orderId))[0].cashShiftId).toBeNull();
    expect(await prisma.cashShiftAdjustment.count({ where: { shiftId: shift.shiftId } })).toBe(0);
    await setMode('OPTIONAL');
  });

  it('"Sin cajas" sin conexión: sin turno, sin aviso, pero el pago lleva la hora de la venta', async () => {
    await closeAllShifts();
    await setMode('DISABLED');
    const queuedAt = new Date(Date.now() - 90 * 60 * 1000);

    const result = await createPosOrderService(employeeIds.cashier, offlineSale(queuedAt, { cashShiftId: 'ignored-in-disabled' }), cashierCash);

    const [payment] = await paymentsOf(result.orderId);
    expect(payment.cashShiftId).toBeNull();
    expect(payment.paidAt!.getTime()).toBe(queuedAt.getTime());
    const warnings = await offlineWarningCodes(result.orderId);
    expect(warnings).not.toContain('CASH_SHIFT_UNKNOWN');
    expect(warnings).not.toContain('CASH_SHIFT_MISSING');
    await setMode('OPTIONAL');
  });

  it('"Sin cajas" en línea: paidAt queda en "ahora" (no se pasa)', async () => {
    await closeAllShifts();
    await setMode('DISABLED');

    const result = await createPosOrderService(employeeIds.cashier, sale(), cashierCash);

    const [payment] = await paymentsOf(result.orderId);
    expect(Math.abs(payment.paidAt!.getTime() - Date.now())).toBeLessThan(60_000);
    await setMode('OPTIONAL');
  });

  it('tienda fuera de la bandera con la fila en REQUIRED: se vende y se cobra como siempre, sin turno ni rechazo', async () => {
    const outsideSale = (overrides: Partial<PosOrderInput> = {}): PosOrderInput => ({
      storeId: outsideStoreId,
      branchId: outsideBranchId,
      items: [{ variantId: outsideVariantId, productId: outsideProductId, quantity: 1, price: 1000 }],
      payments: [{ method: 'CASH', amount: 1000 }],
      ...overrides,
    });

    const paid = await createPosOrderService(employeeIds.cashier, outsideSale(), cashierCash);
    const unpaid = await createPosOrderService(employeeIds.cashier, outsideSale({ checkoutMode: 'UNPAID', payments: [] }), cashierCash);
    await addOrderPaymentService(employeeIds.cashier, outsideStoreId, { orderId: unpaid.orderId, payments: [{ method: 'CASH', amount: 1000 }], cashActor: cashierCash });
    const queuedAt = new Date(Date.now() - 60 * 60 * 1000);
    const offline = await createPosOrderService(employeeIds.cashier, outsideSale({ offlineQueuedAt: queuedAt.toISOString(), clientReferenceId: crypto.randomUUID(), cashShiftId: 'x' }), cashierCash);

    expect((await paymentsOf(paid.orderId))[0].cashShiftId).toBeNull();
    expect((await paymentsOf(unpaid.orderId))[0].cashShiftId).toBeNull();
    const [offlinePayment] = await paymentsOf(offline.orderId);
    expect(offlinePayment.cashShiftId).toBeNull();
    expect(offlinePayment.paidAt!.getTime()).toBe(queuedAt.getTime());
    expect(await offlineWarningCodes(offline.orderId)).not.toContain('CASH_SHIFT_UNKNOWN');
    expect(await orderCount(outsideStoreId)).toBe(3);
  });
});

describe('carrera: una venta y el cierre del mismo turno a la vez', () => {
  it('cinco rondas: nunca un error de Postgres; la venta o entra en el turno y el cierre la cuenta, o se rechaza con CASH_SHIFT_CHANGED', async () => {
    await setMode('OPTIONAL');

    for (let round = 0; round < 5; round++) {
      await closeAllShifts();
      const shift = await openShift(register1Id, employeeIds.cashier);

      const [saleResult, closeResult] = await Promise.allSettled([
        createPosOrderService(employeeIds.cashier, sale({ cashShiftId: shift.shiftId, payments: [{ method: 'CASH', amount: 1000 }] }), cashierCash),
        closeCashShiftService(
          { shiftId: shift.shiftId, storeId: STORE_ID, registerId: register1Id, countedCash: 0, differenceReason: 'carrera', withdrawal: 0 },
          shiftActor(employeeIds.supervisor, true),
        ),
      ]);

      const saleOutcome = saleResult.status === 'fulfilled' ? 'ok' : (saleResult.reason as Error).message;
      const closeOutcome = closeResult.status === 'fulfilled' ? 'ok' : (closeResult.reason as Error).message;

      expect({ round, closeOutcome }).toEqual({ round, closeOutcome: 'ok' });
      expect({ round, saleAllowed: saleOutcome === 'ok' || saleOutcome === CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CHANGED }).toEqual({ round, saleAllowed: true });

      const linked = await prisma.orderPayment.count({ where: { cashShiftId: shift.shiftId } });
      const closed = await prisma.cashShift.findUniqueOrThrow({ where: { id: shift.shiftId } });
      if (saleOutcome === 'ok') {
        // The close waited for the sale in flight and counted it
        expect(linked).toBe(1);
        expect(closed.closingExpectedCash!.toNumber()).toBe(1000);
      } else {
        expect(linked).toBe(0);
        expect(closed.closingExpectedCash!.toNumber()).toBe(0);
      }
    }
  });
});
