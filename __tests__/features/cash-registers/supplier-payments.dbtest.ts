/**
 * Pagos a proveedor con plata asignada — contra la base de pruebas (cash registers stage 16,
 * spec §4.8, §8, §9; tasks.md etapa 16)
 *
 * Llama a los servicios reales (mismo patrón que `offline-shifts.dbtest.ts`): `requireAuth` y
 * `requireStoreAccessForAction` piden el contexto de una request de Next y no se ejercitan acá; los
 * permisos de las acciones están en `supplier-payment-actions.test.ts`. `notifyCashEvent` está
 * mockeado para anotar los eventos (sin avisos ni mails reales).
 *
 * - Asignar sin aporte (con la caja libre y con turno): solo el pendiente. Con aporte y turno
 *   abierto: un ingreso `OWNER_CONTRIBUTION` en el turno (y al cerrar con ese conteo, sin
 *   diferencia). Con la caja libre: un ingreso sin turno, `lastClosedCash` sube y el próximo turno
 *   abre sin diferencia. "Sin cajas": se rechaza con y sin aporte, sin escribir nada. Caja
 *   bloqueada por el plan o archivada: rechazo.
 * - Asignar y archivar la caja a la vez: nunca queda un pendiente en una caja archivada.
 * - Pagar: sin turno abierto (rechazo); camino feliz (egreso vinculado, pendiente `PAID`); monto
 *   distinto del asignado (guarda `paidAmount`, el evento lleva los dos); `recordedAfterReveal`
 *   después de "Ver diferencia"; permisos (cajero del turno, otro cajero, supervisor, dueño); un
 *   pendiente de otra caja que la del turno; dos veces a la vez (un solo egreso); pagar y cancelar
 *   a la vez (uno solo gana); pagar y anular a la vez (nunca más de un egreso vinculado).
 * - Corregir y cancelar solo en `PENDING` (pagado o cancelado: `SUPPLIER_PAYMENT_NOT_PENDING`); en
 *   "Sin cajas" siguen funcionando; no mueven plata.
 * - Un `CONFLICT` sin cerrar: con un `OPEN` en la misma caja, pagar y asignar con aporte van al
 *   `OPEN`; con solo el `CONFLICT`, la caja es libre (el aporte sube `lastClosedCash`) y pagar
 *   rechaza por falta de turno.
 * - Anular el egreso: reabre el pendiente a `PENDING` (sin monto pagado ni quién lo resolvió),
 *   desvincula el movimiento y deja pagarlo otra vez; con la caja archivada se rechaza con
 *   `SUPPLIER_PAYMENT_REGISTER_ARCHIVED` y no cambia nada; un egreso común se anula como siempre.
 * - Archivar una caja con un pendiente se rechaza (`REGISTER_HAS_SUPPLIER_PAYMENTS`); cancelado, se
 *   puede.
 * - La base: `cash_movements.supplier_payment_id` es único.
 *
 * La tienda usa el id de `CASH_REGISTERS_PREVIEW_STORE_IDS[0]` (la bandera, §4.18), como los demás
 * dbtests de cajas. Todo se limpia filtrando por el mail del dueño (nunca por un valor que pueda ser
 * `undefined`). La siembra va en el `beforeAll` de primer nivel y no hay describes anidados (en bun
 * 1.2.2 un describe anidado corre antes que los tests de su padre). Cada caso empieza con
 * `resetState()` en su propio cuerpo: nada de consultas en un `afterEach` asíncrono. Los errores
 * esperados, con try/catch (`rejectionOf`), nunca `expect().rejects` contra la base. Concurrencia:
 * `Promise.allSettled` de los servicios reales, más la invariante.
 *
 * Crea y borra filas reales: corre solo con `bun run test:db` (agent-os/test-database.md).
 */

import { AccountType } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, mock, setDefaultTimeout } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { SUPPLIER_PAYMENT_PAID_REASON } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import type { CashShiftActor } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

// Every cash event, so the tests can check what each service announced
let events: Array<Record<string, unknown>> = [];
mock.module('@/features/cash-registers/services/notify-cash-event.service', () => ({
  notifyCashEvent: (event: Record<string, unknown>) => {
    events.push(event);
  },
}));
// Nothing in these paths may send a real mail
mock.module('@/features/global/services/email.service', () => ({ sendEmail: async () => ({}) }));

const { assignSupplierPaymentService } = await import('@/features/cash-registers/services/assign-supplier-payment.service');
const { updateSupplierPaymentService } = await import('@/features/cash-registers/services/update-supplier-payment.service');
const { paySupplierPaymentService } = await import('@/features/cash-registers/services/pay-supplier-payment.service');
const { cancelSupplierPaymentService } = await import('@/features/cash-registers/services/cancel-supplier-payment.service');
const { voidCashMovementService } = await import('@/features/cash-registers/services/void-cash-movement.service');
const { openCashShiftService } = await import('@/features/cash-registers/services/open-cash-shift.service');
const { closeCashShiftService } = await import('@/features/cash-registers/services/close-cash-shift.service');
const { revealCashShiftCloseService } = await import('@/features/cash-registers/services/reveal-cash-shift-close.service');
const { createCashMovementService } = await import('@/features/cash-registers/services/create-cash-movement.service');
const { archiveCashRegisterService } = await import('@/features/cash-registers/services/archive-cash-register.service');

setDefaultTimeout(120000);

const OWNER_EMAIL = 'cash-supplier-payments-owner@test.com';
const EMPLOYEE_EMAILS = {
  cashierA: 'cash-supplier-payments-cashier-a@test.com',
  cashierB: 'cash-supplier-payments-cashier-b@test.com',
  noMovements: 'cash-supplier-payments-no-movements@test.com',
  supervisor: 'cash-supplier-payments-supervisor@test.com',
} as const;
type EmployeeKey = keyof typeof EMPLOYEE_EMAILS;

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const ROUNDS = 4;

let ownerId: string;
const userIds = {} as Record<EmployeeKey, string>;
let branchId: string;
let registerCounter = 0;

const ownStores = { store: { owner: { email: OWNER_EMAIL } } };

async function cleanup() {
  await prisma.cashSupplierPayment.deleteMany({ where: ownStores });
  await prisma.cashMovement.deleteMany({ where: ownStores });
  // Cascades to method totals, adjustments and count corrections
  await prisma.cashShift.deleteMany({ where: ownStores });
  await prisma.cashRegister.deleteMany({ where: ownStores });
  await prisma.storeCashSettings.deleteMany({ where: ownStores });
  await prisma.storeEmployee.deleteMany({ where: ownStores });
  await prisma.activityLog.deleteMany({ where: ownStores });
  await prisma.branch.deleteMany({ where: ownStores });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, ...Object.values(EMPLOYEE_EMAILS)] } } });
}

/** At the start of each case: no payments, movements, shifts nor registers left, the store in "Opcional", the plan ENTERPRISE. */
async function resetState() {
  await prisma.cashSupplierPayment.deleteMany({ where: ownStores });
  await prisma.cashMovement.deleteMany({ where: ownStores });
  await prisma.cashShift.deleteMany({ where: ownStores });
  await prisma.cashRegister.deleteMany({ where: ownStores });
  await prisma.storeCashSettings.updateMany({ where: { storeId: STORE_ID }, data: { mode: 'OPTIONAL' } });
  await prisma.subscription.updateMany({ where: { userId: ownerId }, data: { accountType: AccountType.ENTERPRISE } });
  events = [];
}

/** Awaits a call and returns its error message, or null. Never `expect().rejects` against a real DB. */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

async function createRegister(lastClosedCash = 0) {
  registerCounter += 1;
  return prisma.cashRegister.create({ data: { storeId: STORE_ID, branchId, name: `Caja ${registerCounter}`, lastClosedCash } });
}

const ADMIN = () => ({ userId: ownerId });

function actor(key: EmployeeKey | 'owner'): CashShiftActor {
  if (key === 'owner') return { userId: ownerId, isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true };
  return {
    userId: userIds[key],
    isOwner: false,
    canOperate: true,
    canRecordMovements: key !== 'noMovements',
    isSupervisor: key === 'supervisor',
  };
}

/** The cashier opens the register's shift, counting what the register holds (no reason is asked). */
async function openShift(key: EmployeeKey, registerId: string, countedCash = 0) {
  const result = await openCashShiftService({ storeId: STORE_ID, branchId, registerId, countedCash }, { userId: userIds[key], isOwner: false });
  return result;
}

function closeShift(key: EmployeeKey | 'owner', shiftId: string, registerId: string, countedCash: number) {
  return closeCashShiftService({ storeId: STORE_ID, shiftId, registerId, countedCash, withdrawal: 0 }, actor(key));
}

function assign(registerId: string, overrides: Partial<{ supplierName: string; assignedAmount: number; note: string | null; contributeNow: boolean }> = {}) {
  return assignSupplierPaymentService(
    { storeId: STORE_ID, registerId, branchId, supplierName: 'Arcor', assignedAmount: 90000, note: null, contributeNow: false, ...overrides },
    ADMIN(),
  );
}

function pay(paymentId: string, registerId: string, who: EmployeeKey | 'owner', paidAmount = 90000, reason: string | null = null) {
  return paySupplierPaymentService({ storeId: STORE_ID, supplierPaymentId: paymentId, registerId, paidAmount, reason }, actor(who));
}

function cancel(paymentId: string, reason = 'Ya no hace falta') {
  return cancelSupplierPaymentService({ storeId: STORE_ID, supplierPaymentId: paymentId, reason }, ADMIN());
}

function update(paymentId: string, assignedAmount = 91000, supplierName = 'Arcor SA') {
  return updateSupplierPaymentService({ storeId: STORE_ID, supplierPaymentId: paymentId, supplierName, assignedAmount, note: 'Corregido' }, ADMIN());
}

function voidMovement(movementId: string, shiftId: string, who: EmployeeKey | 'owner' = 'owner') {
  return voidCashMovementService({ movementId, storeId: STORE_ID, shiftId, reason: 'Se pagó mal' }, actor(who));
}

const paymentOf = (id: string) => prisma.cashSupplierPayment.findUniqueOrThrow({ where: { id } });
const registerOf = (id: string) => prisma.cashRegister.findUniqueOrThrow({ where: { id } });
const shiftOf = (id: string) => prisma.cashShift.findUniqueOrThrow({ where: { id } });
const movementsOf = (registerId: string) => prisma.cashMovement.findMany({ where: { registerId }, orderBy: { createdAt: 'asc' } });
const linkedMovementsOf = (paymentId: string) => prisma.cashMovement.findMany({ where: { supplierPaymentId: paymentId } });
const num = (value: { toNumber(): number } | null | undefined) => (value == null ? null : value.toNumber());

/** A register with an open shift of `key`, and a pending payment of 90.000 assigned to it, with no contribution. */
async function registerWithShiftAndPayment(key: EmployeeKey = 'cashierA') {
  const register = await createRegister();
  const shift = await openShift(key, register.id);
  const { supplierPaymentId } = await assign(register.id);
  return { register, shiftId: shift.shiftId, paymentId: supplierPaymentId };
}

/** An unclosed CONFLICT shift written directly (the offline clash, stage 19), on a register. */
function createUnclosedConflict(registerId: string, key: EmployeeKey = 'cashierB') {
  return prisma.cashShift.create({
    data: {
      storeId: STORE_ID,
      branchId,
      registerId,
      openedByUserId: userIds[key],
      openingExpectedCash: 0,
      openingCountedCash: 0,
      status: 'CONFLICT',
      clientReferenceId: crypto.randomUUID(),
    },
  });
}

beforeAll(async () => {
  await cleanup();

  const owner = await prisma.user.create({
    data: { email: OWNER_EMAIL, username: 'cashsupplierpaymentsowner', supabaseId: 'cash-supplier-payments-owner' },
  });
  ownerId = owner.id;
  // ENTERPRISE: many registers per branch, so no case runs into the plan limit (the plan case lowers it and `resetState` restores it)
  await prisma.subscription.create({ data: { userId: ownerId, accountType: AccountType.ENTERPRISE } });

  await prisma.store.create({ data: { id: STORE_ID, name: 'Cash Supplier Payments', subdomain: 'cash-supplier-payments-test', ownerId } });
  branchId = (await prisma.branch.create({ data: { name: 'Principal', storeId: STORE_ID, isMain: true } })).id;
  await prisma.storeCashSettings.create({ data: { storeId: STORE_ID, mode: 'OPTIONAL', closeTolerance: 0, blindClose: false } });

  for (const key of Object.keys(EMPLOYEE_EMAILS) as EmployeeKey[]) {
    const user = await prisma.user.create({
      data: { email: EMPLOYEE_EMAILS[key], username: `cashsupplierpayments${key.toLowerCase()}`, supabaseId: `cash-supplier-payments-${key}` },
    });
    userIds[key] = user.id;
  }
  await prisma.storeEmployee.createMany({
    data: [
      { storeId: STORE_ID, userId: userIds.cashierA, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true },
      { storeId: STORE_ID, userId: userIds.cashierB, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true },
      { storeId: STORE_ID, userId: userIds.noMovements, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: false },
      {
        storeId: STORE_ID,
        userId: userIds.supervisor,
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

describe('asignar: sin aporte', () => {
  it('con la caja libre: solo el pendiente (PENDING, con proveedor, monto, nota y quién), sin movimiento ni cambio de efectivo', async () => {
    await resetState();
    const register = await createRegister(5000);

    const { supplierPaymentId } = await assign(register.id, { note: 'Entrega del lunes' });

    const payment = await paymentOf(supplierPaymentId);
    expect(payment).toMatchObject({
      storeId: STORE_ID,
      registerId: register.id,
      supplierName: 'Arcor',
      note: 'Entrega del lunes',
      status: 'PENDING',
      createdByUserId: ownerId,
      paidAmount: null,
      resolvedAt: null,
    });
    expect(num(payment.assignedAmount)).toBe(90000);
    expect(await movementsOf(register.id)).toEqual([]);
    expect(num((await registerOf(register.id)).lastClosedCash)).toBe(5000);
    expect(events).toEqual([expect.objectContaining({ kind: 'SUPPLIER_PAYMENT_ASSIGNED', supplierPaymentId, contributed: false, assignedAmount: 90000 })]);
  });

  it('con un turno abierto en la caja: tampoco toca el turno (ni ingreso ni diferencia)', async () => {
    await resetState();
    const register = await createRegister();
    const shift = await openShift('cashierA', register.id);

    const { supplierPaymentId } = await assign(register.id);

    expect((await paymentOf(supplierPaymentId)).status).toBe('PENDING');
    expect(await movementsOf(register.id)).toEqual([]);
    expect((await shiftOf(shift.shiftId)).status).toBe('OPEN');
  });
});

describe('asignar: con aporte', () => {
  it('con un turno abierto: un ingreso OWNER_CONTRIBUTION en el turno; al cerrar contando el aporte no hay diferencia', async () => {
    await resetState();
    const register = await createRegister();
    const shift = await openShift('cashierA', register.id);

    const { supplierPaymentId } = await assign(register.id, { contributeNow: true });

    const movements = await movementsOf(register.id);
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({
      shiftId: shift.shiftId,
      type: 'INCOME',
      category: 'OWNER_CONTRIBUTION',
      createdByUserId: ownerId,
      reason: 'Aporte para pago a proveedor: Arcor',
      supplierPaymentId: null,
      recordedAfterReveal: false,
    });
    expect(num(movements[0].amount)).toBe(90000);
    expect((await paymentOf(supplierPaymentId)).status).toBe('PENDING');
    // Nothing between shifts: the register's own cash only moves when the shift closes
    expect(num((await registerOf(register.id)).lastClosedCash)).toBe(0);

    const closed = await closeShift('cashierA', shift.shiftId, register.id, 90000);
    expect(closed.closingExpectedCash).toBe(90000);
    expect(closed.closingDifference).toBe(0);
    expect(num((await registerOf(register.id)).lastClosedCash)).toBe(90000);
    expect(events.find((event) => event.kind === 'SUPPLIER_PAYMENT_ASSIGNED')).toMatchObject({ contributed: true });
  });

  it('con la caja libre: un ingreso sin turno, lastClosedCash sube y el próximo turno abre sin diferencia', async () => {
    await resetState();
    const register = await createRegister(1000);

    const { supplierPaymentId } = await assign(register.id, { contributeNow: true });

    const movements = await movementsOf(register.id);
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({ shiftId: null, type: 'INCOME', category: 'OWNER_CONTRIBUTION', reason: 'Aporte para pago a proveedor: Arcor' });
    expect(num(movements[0].amount)).toBe(90000);
    expect(num((await registerOf(register.id)).lastClosedCash)).toBe(91000);
    expect((await paymentOf(supplierPaymentId)).status).toBe('PENDING');

    // The next shift counts 91.000 and opens with no difference and no reason asked
    const opened = await openShift('cashierA', register.id, 91000);
    expect(opened.openingExpectedCash).toBe(91000);
    expect(opened.openingDifference).toBe(0);
  });

  it('con un CONFLICT sin cerrar y un OPEN en la misma caja: el aporte va al turno OPEN', async () => {
    await resetState();
    const register = await createRegister();
    const open = await openShift('cashierA', register.id);
    const conflict = await createUnclosedConflict(register.id);

    await assign(register.id, { contributeNow: true });

    const movements = await movementsOf(register.id);
    expect(movements).toHaveLength(1);
    expect(movements[0].shiftId).toBe(open.shiftId);
    expect(movements[0].shiftId).not.toBe(conflict.id);
  });

  it('con SOLO un CONFLICT sin cerrar: la caja es libre, el aporte sube lastClosedCash y no entra en el CONFLICT', async () => {
    await resetState();
    const register = await createRegister();
    await createUnclosedConflict(register.id);

    await assign(register.id, { contributeNow: true });

    const movements = await movementsOf(register.id);
    expect(movements).toHaveLength(1);
    expect(movements[0].shiftId).toBeNull();
    expect(num((await registerOf(register.id)).lastClosedCash)).toBe(90000);
  });
});

describe('asignar: rechazos', () => {
  it('"Sin cajas": se rechaza con y sin aporte, sin escribir nada (ni pendiente ni plata)', async () => {
    await resetState();
    const register = await createRegister(2000);
    await prisma.storeCashSettings.updateMany({ where: { storeId: STORE_ID }, data: { mode: 'DISABLED' } });

    const withoutContribution = await rejectionOf(assign(register.id, { contributeNow: false }));
    const withContribution = await rejectionOf(assign(register.id, { contributeNow: true }));

    expect(withoutContribution).toBe(CASH_REGISTERS_ERROR_MESSAGES.DISABLED);
    expect(withContribution).toBe(CASH_REGISTERS_ERROR_MESSAGES.DISABLED);
    expect(await prisma.cashSupplierPayment.count({ where: { registerId: register.id } })).toBe(0);
    expect(await movementsOf(register.id)).toEqual([]);
    expect(num((await registerOf(register.id)).lastClosedCash)).toBe(2000);
    expect(events).toEqual([]);
  });

  it('caja bloqueada por el plan (FREE: 1 caja por sucursal): rechazo con y sin aporte; la primera caja sí se puede', async () => {
    await resetState();
    const first = await prisma.cashRegister.create({ data: { storeId: STORE_ID, branchId, name: 'Plan 1', createdAt: new Date('2026-01-01T00:00:00Z') } });
    const second = await prisma.cashRegister.create({ data: { storeId: STORE_ID, branchId, name: 'Plan 2', createdAt: new Date('2026-01-02T00:00:00Z') } });
    await prisma.subscription.updateMany({ where: { userId: ownerId }, data: { accountType: AccountType.FREE } });

    const withoutContribution = await rejectionOf(assign(second.id, { contributeNow: false }));
    const withContribution = await rejectionOf(assign(second.id, { contributeNow: true }));

    expect(withoutContribution).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    expect(withContribution).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    expect(await prisma.cashSupplierPayment.count({ where: { registerId: second.id } })).toBe(0);
    expect(await movementsOf(second.id)).toEqual([]);

    const allowed = await assign(first.id);
    expect((await paymentOf(allowed.supplierPaymentId)).registerId).toBe(first.id);
  });

  it('caja archivada: rechazo con y sin aporte, nada escrito', async () => {
    await resetState();
    const register = await createRegister();
    await prisma.cashRegister.update({ where: { id: register.id }, data: { deletedAt: new Date() } });

    expect(await rejectionOf(assign(register.id, { contributeNow: false }))).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    expect(await rejectionOf(assign(register.id, { contributeNow: true }))).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    expect(await prisma.cashSupplierPayment.count({ where: { registerId: register.id } })).toBe(0);
    expect(await movementsOf(register.id)).toEqual([]);
  });

  it('una caja que no existe: REGISTER_UNAVAILABLE', async () => {
    await resetState();
    expect(await rejectionOf(assign('register-that-does-not-exist'))).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
  });
});

describe('asignar y archivar la caja a la vez', () => {
  it('nunca queda un pendiente en una caja archivada: gana uno, el otro rechaza', async () => {
    await resetState();
    // The branch's last active register cannot be archived: keep one aside
    await createRegister();

    for (let round = 0; round < ROUNDS; round++) {
      const register = await createRegister(0);

      const [assigned, archived] = await Promise.allSettled([
        assign(register.id),
        archiveCashRegisterService({ registerId: register.id, storeId: STORE_ID, branchId }, ADMIN()),
      ]);

      const after = await registerOf(register.id);
      const pending = await prisma.cashSupplierPayment.count({ where: { registerId: register.id, status: 'PENDING' } });

      // The invariant
      expect(after.deletedAt !== null && pending > 0).toBe(false);

      if (assigned.status === 'fulfilled') {
        expect(archived.status).toBe('rejected');
        expect((archived as PromiseRejectedResult).reason.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_HAS_SUPPLIER_PAYMENTS);
        expect(pending).toBe(1);
        expect(after.deletedAt).toBeNull();
      } else {
        expect(archived.status).toBe('fulfilled');
        expect(assigned.reason.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
        expect(pending).toBe(0);
        expect(after.deletedAt).not.toBeNull();
      }
    }
  });
});

describe('pagar', () => {
  it('sin turno abierto en la caja: SUPPLIER_PAYMENT_SHIFT_REQUIRED y el pendiente sigue PENDING', async () => {
    await resetState();
    const register = await createRegister();
    const { supplierPaymentId } = await assign(register.id);

    const error = await rejectionOf(pay(supplierPaymentId, register.id, 'owner'));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_SHIFT_REQUIRED);
    expect((await paymentOf(supplierPaymentId)).status).toBe('PENDING');
    expect(await movementsOf(register.id)).toEqual([]);
  });

  it('el cajero del turno: un egreso SUPPLIER_PAYMENT vinculado en su turno, el pendiente queda PAID', async () => {
    await resetState();
    const { register, shiftId, paymentId } = await registerWithShiftAndPayment();
    events = [];

    const result = await pay(paymentId, register.id, 'cashierA');

    expect(result).toEqual({ supplierPaymentId: paymentId, movementId: expect.any(String), shiftId });
    const movements = await movementsOf(register.id);
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({
      id: result.movementId,
      shiftId,
      type: 'EXPENSE',
      category: 'SUPPLIER_PAYMENT',
      supplierName: 'Arcor',
      supplierPaymentId: paymentId,
      createdByUserId: userIds.cashierA,
      reason: SUPPLIER_PAYMENT_PAID_REASON,
      recordedAfterReveal: false,
      voidedAt: null,
    });
    expect(num(movements[0].amount)).toBe(90000);

    const payment = await paymentOf(paymentId);
    expect(payment.status).toBe('PAID');
    expect(num(payment.paidAmount)).toBe(90000);
    expect(payment.resolvedByUserId).toBe(userIds.cashierA);
    expect(payment.resolvedAt).not.toBeNull();
    expect(events).toEqual([
      expect.objectContaining({ kind: 'SUPPLIER_PAYMENT_PAID', supplierPaymentId: paymentId, movementId: result.movementId, assignedAmount: 90000, paidAmount: 90000 }),
    ]);
  });

  it('un monto distinto del asignado: el egreso y paidAmount llevan lo pagado, assignedAmount no cambia, el evento lleva los dos', async () => {
    await resetState();
    const { register, paymentId } = await registerWithShiftAndPayment();
    events = [];

    await pay(paymentId, register.id, 'cashierA', 92000, 'Pagué con la factura del mes');

    const payment = await paymentOf(paymentId);
    expect(num(payment.assignedAmount)).toBe(90000);
    expect(num(payment.paidAmount)).toBe(92000);
    const movements = await movementsOf(register.id);
    expect(num(movements[0].amount)).toBe(92000);
    expect(movements[0].reason).toBe('Pagué con la factura del mes');
    expect(events[0]).toMatchObject({ kind: 'SUPPLIER_PAYMENT_PAID', assignedAmount: 90000, paidAmount: 92000 });
  });

  it('un motivo con "que" y "www" queda completo en el egreso', async () => {
    await resetState();
    const { register, paymentId } = await registerWithShiftAndPayment();

    await pay(paymentId, register.id, 'cashierA', 90000, 'que pague www.arcor.com');

    expect((await movementsOf(register.id))[0].reason).toBe('que pague www.arcor.com');
  });

  it('después de "Ver diferencia" (el esperado ya se mostró): el egreso queda recordedAfterReveal', async () => {
    await resetState();
    const { register, shiftId, paymentId } = await registerWithShiftAndPayment();
    await revealCashShiftCloseService({ storeId: STORE_ID, shiftId, countedCash: 0 }, actor('cashierA'));
    expect((await shiftOf(shiftId)).expectedRevealedAt).not.toBeNull();

    await pay(paymentId, register.id, 'cashierA');

    expect((await movementsOf(register.id))[0].recordedAfterReveal).toBe(true);
  });

  it('un cajero del turno sin "Movimientos de caja": FORBIDDEN, nada escrito', async () => {
    await resetState();
    const register = await createRegister();
    await openShift('noMovements', register.id);
    const { supplierPaymentId } = await assign(register.id);

    const error = await rejectionOf(pay(supplierPaymentId, register.id, 'noMovements'));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect((await paymentOf(supplierPaymentId)).status).toBe('PENDING');
    expect(await movementsOf(register.id)).toEqual([]);
  });

  it('otro cajero (que no supervisa) en el turno ajeno: FORBIDDEN; el supervisor y el dueño sí pueden', async () => {
    await resetState();
    const { register, shiftId, paymentId } = await registerWithShiftAndPayment('cashierA');

    expect(await rejectionOf(pay(paymentId, register.id, 'cashierB'))).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect((await paymentOf(paymentId)).status).toBe('PENDING');

    const bySupervisor = await pay(paymentId, register.id, 'supervisor');
    expect(bySupervisor.shiftId).toBe(shiftId);
    expect((await paymentOf(paymentId)).resolvedByUserId).toBe(userIds.supervisor);

    // And the owner, on another payment of the same register
    const second = await assign(register.id, { supplierName: 'Quilmes', assignedAmount: 10000 });
    const byOwner = await pay(second.supplierPaymentId, register.id, 'owner', 10000);
    expect(byOwner.shiftId).toBe(shiftId);
  });

  it('con un CONFLICT sin cerrar y un OPEN en la misma caja: el egreso va al OPEN', async () => {
    await resetState();
    const { register, shiftId, paymentId } = await registerWithShiftAndPayment('cashierA');
    const conflict = await createUnclosedConflict(register.id);

    const result = await pay(paymentId, register.id, 'owner');

    expect(result.shiftId).toBe(shiftId);
    expect(result.shiftId).not.toBe(conflict.id);
    expect((await movementsOf(register.id))[0].shiftId).toBe(shiftId);
  });

  it('con SOLO un CONFLICT sin cerrar: no hay turno, SUPPLIER_PAYMENT_SHIFT_REQUIRED', async () => {
    await resetState();
    const register = await createRegister();
    await createUnclosedConflict(register.id);
    const { supplierPaymentId } = await assign(register.id);

    const error = await rejectionOf(pay(supplierPaymentId, register.id, 'owner'));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_SHIFT_REQUIRED);
    expect(await movementsOf(register.id)).toEqual([]);
  });

  it('un pendiente de OTRA caja que la del turno: SUPPLIER_PAYMENT_NOT_FOUND, nada escrito', async () => {
    await resetState();
    const registerA = await createRegister();
    const registerB = await createRegister();
    await openShift('cashierA', registerB.id);
    const { supplierPaymentId } = await assign(registerA.id);

    // The action never sends this (it reads the register from the payment); the service must still refuse it
    const error = await rejectionOf(pay(supplierPaymentId, registerB.id, 'cashierA'));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);
    expect((await paymentOf(supplierPaymentId)).status).toBe('PENDING');
    expect(await movementsOf(registerB.id)).toEqual([]);
  });

  it('un pendiente que no existe: SUPPLIER_PAYMENT_NOT_FOUND', async () => {
    await resetState();
    const register = await createRegister();
    await openShift('cashierA', register.id);

    expect(await rejectionOf(pay('payment-that-does-not-exist', register.id, 'cashierA'))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);
  });

  it('un pendiente ya pagado o cancelado: SUPPLIER_PAYMENT_NOT_PENDING, sin un segundo egreso', async () => {
    await resetState();
    const { register, paymentId } = await registerWithShiftAndPayment();
    await pay(paymentId, register.id, 'cashierA');
    const cancelled = await assign(register.id, { supplierName: 'Quilmes' });
    await cancel(cancelled.supplierPaymentId);

    expect(await rejectionOf(pay(paymentId, register.id, 'cashierA'))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
    expect(await rejectionOf(pay(cancelled.supplierPaymentId, register.id, 'cashierA'))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
    expect(await movementsOf(register.id)).toHaveLength(1);
  });

  it('turno cerrado: ya no hay turno abierto, rechaza (el pendiente espera al próximo)', async () => {
    await resetState();
    const { register, shiftId, paymentId } = await registerWithShiftAndPayment();
    await closeShift('cashierA', shiftId, register.id, 0);

    expect(await rejectionOf(pay(paymentId, register.id, 'owner'))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_SHIFT_REQUIRED);
    expect((await paymentOf(paymentId)).status).toBe('PENDING');
  });
});

describe('pagar a la vez', () => {
  it('dos veces a la vez: uno solo gana, el otro es NOT_PENDING, un solo egreso vinculado', async () => {
    await resetState();

    for (let round = 0; round < ROUNDS; round++) {
      const { register, paymentId } = await registerWithShiftAndPayment(round % 2 === 0 ? 'cashierA' : 'cashierB');

      const [first, second] = await Promise.allSettled([pay(paymentId, register.id, 'owner'), pay(paymentId, register.id, 'owner')]);

      const results = [first, second];
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      const rejected = results.find((result) => result.status === 'rejected') as PromiseRejectedResult;
      expect(rejected.reason.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
      expect(await linkedMovementsOf(paymentId)).toHaveLength(1);
      expect(await movementsOf(register.id)).toHaveLength(1);
      expect((await paymentOf(paymentId)).status).toBe('PAID');

      // Free the shift for the next round (a cashier holds one open shift per store)
      await prisma.cashShift.updateMany({ where: { registerId: register.id }, data: { status: 'CLOSED', closedAt: new Date() } });
    }
  });

  it('pagar y cancelar a la vez: gana uno; PAID si y solo si hay un egreso, CANCELLED sin egreso', async () => {
    await resetState();

    for (let round = 0; round < ROUNDS; round++) {
      const { register, paymentId } = await registerWithShiftAndPayment(round % 2 === 0 ? 'cashierA' : 'cashierB');

      const [paid, cancelled] = await Promise.allSettled([pay(paymentId, register.id, 'owner'), cancel(paymentId)]);

      const payment = await paymentOf(paymentId);
      const expenses = await movementsOf(register.id);

      if (paid.status === 'fulfilled') {
        expect(cancelled.status).toBe('rejected');
        expect((cancelled as PromiseRejectedResult).reason.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
        expect(payment.status).toBe('PAID');
        expect(expenses).toHaveLength(1);
      } else {
        expect(cancelled.status).toBe('fulfilled');
        expect(paid.reason.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
        expect(payment.status).toBe('CANCELLED');
        expect(expenses).toHaveLength(0);
      }

      await prisma.cashShift.updateMany({ where: { registerId: register.id }, data: { status: 'CLOSED', closedAt: new Date() } });
    }
  });

  it('pagar y anular el egreso a la vez: nunca más de un egreso vinculado ni un error de la base', async () => {
    await resetState();

    for (let round = 0; round < ROUNDS; round++) {
      const { register, shiftId, paymentId } = await registerWithShiftAndPayment(round % 2 === 0 ? 'cashierA' : 'cashierB');
      const first = await pay(paymentId, register.id, 'owner');

      const [voided, paidAgain] = await Promise.allSettled([voidMovement(first.movementId, shiftId), pay(paymentId, register.id, 'owner')]);

      expect(voided.status).toBe('fulfilled');
      if (paidAgain.status === 'rejected') {
        // It reached the payment while still PAID: only the expected business error, never a unique violation
        expect(paidAgain.reason.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
      }

      const payment = await paymentOf(paymentId);
      const linked = await linkedMovementsOf(paymentId);
      expect(linked).toHaveLength(payment.status === 'PAID' ? 1 : 0);
      expect(linked.every((movement) => movement.voidedAt === null)).toBe(true);
      expect(payment.status).toBe(paidAgain.status === 'fulfilled' ? 'PAID' : 'PENDING');

      await prisma.cashShift.updateMany({ where: { registerId: register.id }, data: { status: 'CLOSED', closedAt: new Date() } });
    }
  });
});

describe('corregir y cancelar: solo un pendiente PENDING', () => {
  it('corregir uno PENDING: cambia proveedor, monto y nota; no mueve plata ni de caja', async () => {
    await resetState();
    const register = await createRegister(3000);
    const { supplierPaymentId } = await assign(register.id);
    events = [];

    await update(supplierPaymentId, 91000, 'Arcor SA');

    const payment = await paymentOf(supplierPaymentId);
    expect(payment).toMatchObject({ supplierName: 'Arcor SA', note: 'Corregido', status: 'PENDING', registerId: register.id });
    expect(num(payment.assignedAmount)).toBe(91000);
    expect(await movementsOf(register.id)).toEqual([]);
    expect(num((await registerOf(register.id)).lastClosedCash)).toBe(3000);
    expect(events).toEqual([
      expect.objectContaining({
        kind: 'SUPPLIER_PAYMENT_UPDATED',
        before: { supplierName: 'Arcor', assignedAmount: 90000 },
        after: { supplierName: 'Arcor SA', assignedAmount: 91000 },
      }),
    ]);

    // Back to 90.000: the table shows 91.000 and then 90.000
    await update(supplierPaymentId, 90000, 'Arcor');
    expect(num((await paymentOf(supplierPaymentId)).assignedAmount)).toBe(90000);
  });

  it('corregir uno pagado o cancelado: SUPPLIER_PAYMENT_NOT_PENDING, sin cambios', async () => {
    await resetState();
    const { register, paymentId } = await registerWithShiftAndPayment();
    await pay(paymentId, register.id, 'cashierA');
    const toCancel = await assign(register.id, { supplierName: 'Quilmes', assignedAmount: 500 });
    await cancel(toCancel.supplierPaymentId);

    expect(await rejectionOf(update(paymentId))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
    expect(await rejectionOf(update(toCancel.supplierPaymentId))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
    expect(num((await paymentOf(paymentId)).assignedAmount)).toBe(90000);
    expect(num((await paymentOf(toCancel.supplierPaymentId)).assignedAmount)).toBe(500);
  });

  it('cancelar uno PENDING: CANCELLED con el motivo y quién; la plata sigue en la caja', async () => {
    await resetState();
    const register = await createRegister(0);
    const { supplierPaymentId } = await assign(register.id, { contributeNow: true });
    events = [];

    await cancel(supplierPaymentId, 'El proveedor ya cobró');

    const payment = await paymentOf(supplierPaymentId);
    expect(payment).toMatchObject({ status: 'CANCELLED', cancelReason: 'El proveedor ya cobró', resolvedByUserId: ownerId });
    expect(payment.resolvedAt).not.toBeNull();
    // The contribution stays: the owner takes it out with a separate withdrawal
    expect(num((await registerOf(register.id)).lastClosedCash)).toBe(90000);
    expect(await movementsOf(register.id)).toHaveLength(1);
    expect(events).toEqual([expect.objectContaining({ kind: 'SUPPLIER_PAYMENT_CANCELLED', reason: 'El proveedor ya cobró', supplierName: 'Arcor', assignedAmount: 90000 })]);
  });

  it('cancelar uno pagado o ya cancelado: SUPPLIER_PAYMENT_NOT_PENDING', async () => {
    await resetState();
    const { register, paymentId } = await registerWithShiftAndPayment();
    await pay(paymentId, register.id, 'cashierA');
    const other = await assign(register.id, { supplierName: 'Quilmes' });
    await cancel(other.supplierPaymentId);

    expect(await rejectionOf(cancel(paymentId))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
    expect(await rejectionOf(cancel(other.supplierPaymentId))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
    expect((await paymentOf(paymentId)).status).toBe('PAID');
  });

  it('en "Sin cajas": corregir y cancelar siguen funcionando', async () => {
    await resetState();
    const register = await createRegister();
    const first = await assign(register.id);
    const second = await assign(register.id, { supplierName: 'Quilmes' });
    await prisma.storeCashSettings.updateMany({ where: { storeId: STORE_ID }, data: { mode: 'DISABLED' } });

    expect(await rejectionOf(update(first.supplierPaymentId, 95000))).toBeNull();
    expect(await rejectionOf(cancel(second.supplierPaymentId))).toBeNull();

    expect(num((await paymentOf(first.supplierPaymentId)).assignedAmount)).toBe(95000);
    expect((await paymentOf(second.supplierPaymentId)).status).toBe('CANCELLED');
  });

  it('corregir o cancelar uno que no existe: SUPPLIER_PAYMENT_NOT_FOUND', async () => {
    await resetState();
    expect(await rejectionOf(update('payment-that-does-not-exist'))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);
    expect(await rejectionOf(cancel('payment-that-does-not-exist'))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);
  });
});

describe('anular el egreso de un pendiente pagado', () => {
  it('reabre el pendiente a PENDING (sin monto pagado ni quién), desvincula el egreso anulado y se puede pagar otra vez', async () => {
    await resetState();
    const { register, shiftId, paymentId } = await registerWithShiftAndPayment();
    const first = await pay(paymentId, register.id, 'cashierA', 92000);

    await voidMovement(first.movementId, shiftId, 'cashierA');

    const payment = await paymentOf(paymentId);
    expect(payment.status).toBe('PENDING');
    expect(payment.paidAmount).toBeNull();
    expect(payment.resolvedAt).toBeNull();
    expect(payment.resolvedByUserId).toBeNull();
    expect(num(payment.assignedAmount)).toBe(90000);
    const voided = await prisma.cashMovement.findUniqueOrThrow({ where: { id: first.movementId } });
    expect(voided.voidedAt).not.toBeNull();
    expect(voided.supplierPaymentId).toBeNull();
    expect(await linkedMovementsOf(paymentId)).toEqual([]);

    // Paid again: a second expense, linked; the voided one stays voided and unlinked
    const second = await pay(paymentId, register.id, 'cashierA', 90000);
    expect(second.movementId).not.toBe(first.movementId);
    expect((await paymentOf(paymentId)).status).toBe('PAID');
    const linked = await linkedMovementsOf(paymentId);
    expect(linked).toHaveLength(1);
    expect(linked[0].id).toBe(second.movementId);
    expect(await movementsOf(register.id)).toHaveLength(2);
  });

  it('en un turno cerrado, por el dueño: también reabre, con su ajuste MOVEMENT_VOIDED', async () => {
    await resetState();
    const register = await createRegister();
    const { shiftId } = await openShift('cashierA', register.id);
    const { supplierPaymentId: paymentId } = await assign(register.id, { contributeNow: true });
    const paid = await pay(paymentId, register.id, 'cashierA');
    // +90.000 contributed, −90.000 paid: counting 0 closes with no difference
    await closeShift('cashierA', shiftId, register.id, 0);

    await voidMovement(paid.movementId, shiftId, 'owner');

    expect((await paymentOf(paymentId)).status).toBe('PENDING');
    expect(await prisma.cashShiftAdjustment.count({ where: { shiftId, cashMovementId: paid.movementId, kind: 'MOVEMENT_VOIDED' } })).toBeGreaterThan(0);
  });

  it('con la caja ya archivada: SUPPLIER_PAYMENT_REGISTER_ARCHIVED y no cambia nada (ni movimiento, ni pendiente, ni ajuste)', async () => {
    await resetState();
    // A second register keeps the branch with an active one, so the first can be archived
    await createRegister();
    const register = await createRegister();
    const shift = await openShift('cashierA', register.id);
    const { supplierPaymentId } = await assign(register.id, { contributeNow: true });
    const paid = await pay(supplierPaymentId, register.id, 'cashierA');
    // +90.000 contributed, −90.000 paid: counting 0 closes with no difference and nothing left
    const closed = await closeShift('cashierA', shift.shiftId, register.id, 0);
    expect(closed.closingDifference).toBe(0);
    await archiveCashRegisterService({ registerId: register.id, storeId: STORE_ID, branchId }, ADMIN());
    expect((await registerOf(register.id)).deletedAt).not.toBeNull();
    events = [];

    const error = await rejectionOf(voidMovement(paid.movementId, shift.shiftId, 'owner'));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_REGISTER_ARCHIVED);
    const movement = await prisma.cashMovement.findUniqueOrThrow({ where: { id: paid.movementId } });
    expect(movement.voidedAt).toBeNull();
    expect(movement.supplierPaymentId).toBe(supplierPaymentId);
    const payment = await paymentOf(supplierPaymentId);
    expect(payment.status).toBe('PAID');
    expect(num(payment.paidAmount)).toBe(90000);
    expect(await prisma.cashShiftAdjustment.count({ where: { shiftId: shift.shiftId, kind: 'MOVEMENT_VOIDED' } })).toBe(0);
    expect(events).toEqual([]);
  });

  it('un egreso común (sin pendiente) se anula como siempre', async () => {
    await resetState();
    const register = await createRegister();
    const shift = await openShift('cashierA', register.id);
    const expense = await createCashMovementService(
      { shiftId: shift.shiftId, storeId: STORE_ID, type: 'EXPENSE', category: 'OTHER_EXPENSE', amount: 100, reason: 'Hielo' },
      actor('cashierA'),
    );

    await voidMovement(expense.id, shift.shiftId, 'cashierA');

    const movement = await prisma.cashMovement.findUniqueOrThrow({ where: { id: expense.id } });
    expect(movement.voidedAt).not.toBeNull();
    expect(await prisma.cashSupplierPayment.count({ where: { registerId: register.id } })).toBe(0);
  });
});

describe('archivar una caja con pagos pendientes', () => {
  it('con un pendiente: REGISTER_HAS_SUPPLIER_PAYMENTS; cancelado, se puede archivar', async () => {
    await resetState();
    await createRegister();
    const register = await createRegister(0);
    const { supplierPaymentId } = await assign(register.id);

    const blocked = await rejectionOf(archiveCashRegisterService({ registerId: register.id, storeId: STORE_ID, branchId }, ADMIN()));
    expect(blocked).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_HAS_SUPPLIER_PAYMENTS);
    expect((await registerOf(register.id)).deletedAt).toBeNull();

    await cancel(supplierPaymentId);
    await archiveCashRegisterService({ registerId: register.id, storeId: STORE_ID, branchId }, ADMIN());
    expect((await registerOf(register.id)).deletedAt).not.toBeNull();
  });
});

describe('la base', () => {
  it('cash_movements.supplier_payment_id es único: un segundo egreso vinculado al mismo pendiente lo rechaza la base', async () => {
    await resetState();
    const { register, shiftId, paymentId } = await registerWithShiftAndPayment();
    await pay(paymentId, register.id, 'cashierA');

    let code: string | null = null;
    try {
      await prisma.cashMovement.create({
        data: {
          storeId: STORE_ID,
          registerId: register.id,
          shiftId,
          type: 'EXPENSE',
          category: 'SUPPLIER_PAYMENT',
          amount: 1,
          reason: 'duplicado',
          supplierName: 'Arcor',
          createdByUserId: userIds.cashierA,
          supplierPaymentId: paymentId,
        },
      });
    } catch (error) {
      code = (error as { code?: string }).code ?? 'unknown';
    }

    expect(code).toBe('P2002');
    expect(await linkedMovementsOf(paymentId)).toHaveLength(1);
  });
});
