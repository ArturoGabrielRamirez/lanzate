/**
 * Bajas de empleados, quitar "Operar caja" e invitaciones — DB tests (spec §4.0
 * "La regla de orden", §4.12, T27; tasks.md etapa 14a)
 *
 * - Quitar empleado, renunciar y quitar "Operar caja" cierran el turno abierto
 *   sin conteo (`closingCountedCash` null, `leftInRegister` = esperado,
 *   `lastClosedCash` de la caja = esperado), con el `closeKind` de cada caso.
 * - Apertura y baja a la vez (y apertura y "quitar Operar caja" a la vez): una
 *   de las dos gana y nunca queda un turno abierto de alguien dado de baja.
 *   Cierre y baja a la vez: sin deadlock, un solo cierre.
 * - Aceptar otra invitación siendo empleado activo: `alreadyMember`, permisos
 *   intactos, invitación `CANCELLED`; con el límite del plan justo, el dueño
 *   puede invitar a otra persona después. Inactivo: vuelve con los permisos de
 *   la invitación.
 * - Carreras de aceptación: dos invitaciones `PENDING` al mismo mail de alguien
 *   que nunca fue empleado, aceptadas a la vez (una entra, la otra recibe
 *   `alreadyMember` y queda `CANCELLED`, y los permisos son los de la que
 *   entró); la misma invitación aceptada dos veces a la vez (termina
 *   `ACCEPTED`, la cancelación condicionada a `PENDING` no la pisa).
 *
 * Crea y borra filas reales: corre solo con `bun run test:db`
 * (agent-os/test-database.md). Mismo patrón que `cash-shift-close-race.dbtest.ts`.
 * El mail está simulado para que ningún camino pueda mandar uno de verdad.
 */

import { AccountType, CashShiftCloseKind, CashShiftStatus, StoreInvitationStatus } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, mock, setDefaultTimeout } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import type { CashShiftActor } from '@/features/cash-registers/types/cash-registers.types';
import type { EditEmployeePayload, InviteEmployeePayload } from '@/features/employees/types/employee.types';
import { prisma } from '@/lib/prisma';

// Nothing in these paths may send a real mail (the invitees' addresses are fake).
mock.module('@/features/global/services/email.service', () => ({ sendEmail: async () => ({}) }));

const { openCashShiftService } = await import('@/features/cash-registers/services/open-cash-shift.service');
const { closeCashShiftService } = await import('@/features/cash-registers/services/close-cash-shift.service');
const { editEmployeeService, leaveStoreService, removeEmployeeService } = await import(
  '@/features/employees/services/employee-management.service'
);
const { acceptInvitationService } = await import('@/features/employees/services/invitation-acceptance.service');
const { sendInvitationService } = await import('@/features/employees/services/invitation.service');

setDefaultTimeout(120000);

const OWNER_EMAIL = 'employee-lifecycle-blockers-owner@test.com';
const PREVIEW_STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const EMAIL_PREFIX = 'employee-lifecycle-blockers-';
const ALREADY_MEMBER = 'errors.employees.alreadyMember';

let ownerId: string;
let branchId: string;
let personCounter = 0;
let saleNumberCounter = 1;

interface TestEmployee {
  userId: string;
  employeeId: string;
  email: string;
}

async function cleanup() {
  const storeWhere = { store: { owner: { email: OWNER_EMAIL } } };
  await prisma.orderPayment.deleteMany({ where: { order: storeWhere } });
  await prisma.order.deleteMany({ where: storeWhere });
  await prisma.cashMovement.deleteMany({ where: storeWhere });
  await prisma.cashShift.deleteMany({ where: storeWhere });
  await prisma.cashRegister.deleteMany({ where: storeWhere });
  await prisma.storeCashSettings.deleteMany({ where: storeWhere });
  await prisma.storeInvitation.deleteMany({ where: storeWhere });
  await prisma.storeEmployee.deleteMany({ where: storeWhere });
  await prisma.branch.deleteMany({ where: storeWhere });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { OR: [{ email: OWNER_EMAIL }, { email: { startsWith: EMAIL_PREFIX } }] } });
}

const NO_PERMISSIONS = {
  can_create_orders: false,
  can_update_orders: false,
  can_create_products: false,
  can_update_products: false,
  can_manage_stock: false,
  can_approve_batch_adjustments: false,
  can_process_refunds: false,
  can_view_reports: false,
  can_manage_employees: false,
  can_manage_branches: false,
  can_manage_store: false,
  can_manage_promotions: false,
  can_operate_cash_register: false,
  can_record_cash_movements: false,
  can_supervise_cash_registers: false,
};

/** A cashier: can operate and record movements, nothing else. */
const CASHIER_PERMISSIONS = { ...NO_PERMISSIONS, can_operate_cash_register: true, can_record_cash_movements: true };

function ownerActor(): CashShiftActor {
  return { userId: ownerId, isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true };
}

async function createUser(label: string) {
  personCounter++;
  const email = `${EMAIL_PREFIX}${label}-${personCounter}@test.com`;
  const user = await prisma.user.create({
    data: { email, username: `emplifecycle${label.replace(/\W/g, '')}${personCounter}`, supabaseId: `employee-lifecycle-blockers-${label}-${personCounter}` },
  });
  return { userId: user.id, email };
}

/**
 * Closes (directly, no service) every shift a previous test left open at this store, so its registers go back
 * to being free. Each test creates its people before it opens anything, so this never closes one in use.
 */
async function closeLeftoverShifts() {
  await prisma.cashShift.updateMany({
    where: { storeId: PREVIEW_STORE_ID, status: CashShiftStatus.OPEN },
    data: { status: CashShiftStatus.CLOSED, closedAt: new Date() },
  });
}

async function createEmployee(label: string, permissions: Partial<typeof NO_PERMISSIONS> = CASHIER_PERMISSIONS): Promise<TestEmployee> {
  await closeLeftoverShifts();
  const { userId, email } = await createUser(label);
  const employee = await prisma.storeEmployee.create({
    data: { storeId: PREVIEW_STORE_ID, userId, role: 'EMPLOYEE', ...NO_PERMISSIONS, ...permissions },
  });
  return { userId, employeeId: employee.id, email };
}

/**
 * A register that holds `lastClosedCash`. Reuses the oldest register of the store with no open shift, and
 * only creates one when there is none: the plan limits how many registers a branch can have, and the newest
 * ones over the limit are `PLAN_BLOCKED` for opening.
 */
async function createRegister(name: string, lastClosedCash = 1000) {
  const free = await prisma.cashRegister.findFirst({
    where: { storeId: PREVIEW_STORE_ID, branchId, deletedAt: null, shifts: { none: { status: CashShiftStatus.OPEN } } },
    orderBy: { createdAt: 'asc' },
  });
  if (free) return prisma.cashRegister.update({ where: { id: free.id }, data: { lastClosedCash } });
  return prisma.cashRegister.create({ data: { storeId: PREVIEW_STORE_ID, branchId, name, lastClosedCash } });
}

/** Opens a shift for the employee on a fresh register that holds 1000. */
async function openShiftFor(employee: TestEmployee, label: string) {
  const register = await createRegister(`Caja ${label}`);
  const shift = await openCashShiftService(
    { storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 1000 },
    { userId: employee.userId, isOwner: false },
  );
  return { register, shiftId: shift.shiftId };
}

/** A captured CASH payment of 500 on the shift: the expected goes from 1000 to 1500. */
async function collectCash(shiftId: string, amount = 500) {
  const order = await prisma.order.create({
    data: { storeId: PREVIEW_STORE_ID, branchId, channel: 'POS', saleNumber: saleNumberCounter++, subtotal: 0, total: 0 },
  });
  await prisma.orderPayment.create({
    data: { orderId: order.id, method: 'CASH', status: 'CAPTURED', amount, cashShiftId: shiftId, paidAt: new Date() },
  });
}

function removeEmployee(employee: TestEmployee, storeId = PREVIEW_STORE_ID) {
  return removeEmployeeService(employee.employeeId, ownerId, storeId, employee.userId, employee.email, 'Persona de prueba', 'Tienda de prueba', 'Dueño');
}

function editPayload(overrides: Partial<EditEmployeePayload> = {}): EditEmployeePayload {
  return { role: 'EMPLOYEE', ...CASHIER_PERMISSIONS, ...overrides };
}

async function createInvitation(email: string, permissions: Partial<typeof NO_PERMISSIONS> = CASHIER_PERMISSIONS) {
  return prisma.storeInvitation.create({
    data: {
      storeId: PREVIEW_STORE_ID,
      invitedByUserId: ownerId,
      email,
      role: 'EMPLOYEE',
      expiresAt: new Date(Date.now() + 7 * 86_400_000),
      ...NO_PERMISSIONS,
      ...permissions,
    },
  });
}

async function shiftOf(shiftId: string) {
  return prisma.cashShift.findUniqueOrThrow({ where: { id: shiftId } });
}

async function employeeOf(employeeId: string) {
  return prisma.storeEmployee.findUniqueOrThrow({ where: { id: employeeId } });
}

async function invitationOf(id: string) {
  return prisma.storeInvitation.findUniqueOrThrow({ where: { id } });
}

async function openShiftCountOf(userId: string) {
  return prisma.cashShift.count({ where: { storeId: PREVIEW_STORE_ID, openedByUserId: userId, status: CashShiftStatus.OPEN } });
}

/** Message of a rejected `allSettled` entry, `'ok'` for a fulfilled one. */
function outcomeOf(result: PromiseSettledResult<unknown>): string {
  return result.status === 'fulfilled' ? 'ok' : (result.reason as Error).message;
}

/** Awaits a call and returns its error message, or null. */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

/** The shape every "closed without a count" shift has. */
async function expectClosedWithoutCount(shiftId: string, closeKind: CashShiftCloseKind, expected: number) {
  const shift = await shiftOf(shiftId);
  expect(shift.status).toBe(CashShiftStatus.CLOSED);
  expect(shift.closeKind).toBe(closeKind);
  expect(shift.closedAt).not.toBeNull();
  expect(shift.closedByUserId).toBeNull();
  expect(shift.closingCountedCash).toBeNull();
  expect(shift.closingDifference).toBeNull();
  expect(Number(shift.closingExpectedCash)).toBe(expected);
  expect(Number(shift.leftInRegister)).toBe(expected);
  expect(await prisma.cashMovement.count({ where: { shiftId } })).toBe(0); // no closing withdrawal
  const totals = await prisma.cashShiftMethodTotal.findMany({ where: { shiftId } });
  expect(totals.length).toBeGreaterThan(0);
  for (const total of totals) expect(total.declared).toBeNull(); // nobody counted
}

beforeAll(async () => {
  await cleanup();

  const owner = await prisma.user.create({
    data: { email: OWNER_EMAIL, username: 'employeelifecycleblockersowner', supabaseId: 'employee-lifecycle-blockers-owner' },
  });
  ownerId = owner.id;
  await prisma.subscription.create({ data: { userId: owner.id, accountType: AccountType.ENTERPRISE } });

  const store = await prisma.store.create({
    data: { id: PREVIEW_STORE_ID, name: 'Employee Lifecycle Blockers Store', subdomain: 'employee-lifecycle-blockers-test-store', ownerId: owner.id },
  });
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } });
  branchId = branch.id;
  await prisma.storeCashSettings.create({ data: { storeId: store.id, mode: 'OPTIONAL', closeTolerance: 0, blindClose: false } });
});

afterAll(async () => {
  await cleanup();
});

describe('quitar empleado cierra el turno abierto sin conteo', () => {
  it('turno con un cobro en efectivo: queda CLOSED / AUTO_EMPLOYEE_DEACTIVATED con el esperado, la caja queda con ese monto y el empleado inactivo', async () => {
    const employee = await createEmployee('remove');
    const { register, shiftId } = await openShiftFor(employee, 'quitar');
    await collectCash(shiftId, 500);

    await removeEmployee(employee);

    await expectClosedWithoutCount(shiftId, CashShiftCloseKind.AUTO_EMPLOYEE_DEACTIVATED, 1500);
    expect(Number((await prisma.cashRegister.findUniqueOrThrow({ where: { id: register.id } })).lastClosedCash)).toBe(1500);
    const row = await employeeOf(employee.employeeId);
    expect(row.is_active).toBe(false);
    expect(row.fired_at).not.toBeNull();
  });

  it('el siguiente turno de esa caja abre con el monto anterior como esperado (lastClosedCash = esperado)', async () => {
    const employee = await createEmployee('remove-next');
    const { register, shiftId } = await openShiftFor(employee, 'siguiente');
    await collectCash(shiftId, 250);

    await removeEmployee(employee);

    const next = await openCashShiftService(
      { storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 1250 },
      { userId: ownerId, isOwner: true },
    );
    expect(next.openingExpectedCash).toBe(1250);
    expect(next.openingDifference).toBe(0);
    await closeCashShiftService(
      { shiftId: next.shiftId, storeId: PREVIEW_STORE_ID, registerId: register.id, countedCash: 1250, withdrawal: 0 },
      ownerActor(),
    );
  });

  it('empleado sin turno: se da de baja sin tocar ninguna caja ni turno', async () => {
    const employee = await createEmployee('remove-noshift');
    const otherEmployee = await createEmployee('remove-noshift-other');
    const { shiftId: otherShiftId } = await openShiftFor(otherEmployee, 'otro');

    await removeEmployee(employee);

    expect((await employeeOf(employee.employeeId)).is_active).toBe(false);
    expect((await shiftOf(otherShiftId)).status).toBe(CashShiftStatus.OPEN); // someone else's shift is untouched
    expect((await employeeOf(otherEmployee.employeeId)).is_active).toBe(true);
  });

  it('quita a una persona con turno pero NO toca el turno de otro empleado de la misma tienda', async () => {
    const leaving = await createEmployee('remove-pair-a');
    const staying = await createEmployee('remove-pair-b');
    const { shiftId: leavingShiftId } = await openShiftFor(leaving, 'par-a');
    const { shiftId: stayingShiftId } = await openShiftFor(staying, 'par-b');

    await removeEmployee(leaving);

    expect((await shiftOf(leavingShiftId)).status).toBe(CashShiftStatus.CLOSED);
    expect((await shiftOf(stayingShiftId)).status).toBe(CashShiftStatus.OPEN);
  });

  it('un empleado que no es de esa tienda: notFound y el turno sigue abierto', async () => {
    const employee = await createEmployee('remove-foreign');
    const { shiftId } = await openShiftFor(employee, 'ajena');

    const error = await rejectionOf(removeEmployee(employee, 'a-store-that-does-not-exist'));

    expect(error).toBe('errors.employees.notFound');
    expect((await employeeOf(employee.employeeId)).is_active).toBe(true);
    expect((await shiftOf(shiftId)).status).toBe(CashShiftStatus.OPEN);
  });

  it('al quitarlo no puede abrir otro turno: la apertura posterior es rechazada por FORBIDDEN', async () => {
    const employee = await createEmployee('remove-reopen');
    const register = await createRegister('Caja reabrir');
    await removeEmployee(employee);

    const error = await rejectionOf(
      openCashShiftService({ storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 1000 }, { userId: employee.userId, isOwner: false }),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
  });
});

describe('renunciar cierra el turno abierto sin conteo', () => {
  it('leaveStoreService: CLOSED / AUTO_EMPLOYEE_DEACTIVATED con el esperado y el empleado inactivo', async () => {
    const employee = await createEmployee('leave');
    const { register, shiftId } = await openShiftFor(employee, 'renunciar');
    await collectCash(shiftId, 300);

    await leaveStoreService(employee.employeeId, PREVIEW_STORE_ID, employee.userId);

    await expectClosedWithoutCount(shiftId, CashShiftCloseKind.AUTO_EMPLOYEE_DEACTIVATED, 1300);
    expect(Number((await prisma.cashRegister.findUniqueOrThrow({ where: { id: register.id } })).lastClosedCash)).toBe(1300);
    expect((await employeeOf(employee.employeeId)).is_active).toBe(false);
  });

  it('sin turno: solo se desactiva', async () => {
    const employee = await createEmployee('leave-noshift');

    await leaveStoreService(employee.employeeId, PREVIEW_STORE_ID, employee.userId);

    expect((await employeeOf(employee.employeeId)).is_active).toBe(false);
  });
});

describe('quitar "Operar caja" cierra el turno abierto sin conteo', () => {
  it('true → false: CLOSED / AUTO_PERMISSION_REMOVED con el esperado; el empleado sigue activo, sin el permiso', async () => {
    const employee = await createEmployee('perm');
    const { register, shiftId } = await openShiftFor(employee, 'permiso');
    await collectCash(shiftId, 500);

    await editEmployeeService(employee.employeeId, editPayload({ can_operate_cash_register: false }), ownerId, PREVIEW_STORE_ID);

    await expectClosedWithoutCount(shiftId, CashShiftCloseKind.AUTO_PERMISSION_REMOVED, 1500);
    expect(Number((await prisma.cashRegister.findUniqueOrThrow({ where: { id: register.id } })).lastClosedCash)).toBe(1500);
    const row = await employeeOf(employee.employeeId);
    expect(row.is_active).toBe(true);
    expect(row.can_operate_cash_register).toBe(false);
  });

  it('editar otra cosa (el permiso queda prendido): el turno sigue abierto', async () => {
    const employee = await createEmployee('perm-keep');
    const { shiftId } = await openShiftFor(employee, 'conserva');

    await editEmployeeService(employee.employeeId, editPayload({ can_view_reports: true }), ownerId, PREVIEW_STORE_ID);

    expect((await shiftOf(shiftId)).status).toBe(CashShiftStatus.OPEN);
    const row = await employeeOf(employee.employeeId);
    expect(row.can_operate_cash_register).toBe(true);
    expect(row.can_view_reports).toBe(true);
  });

  it('quitar el permiso a alguien sin turno: solo guarda el cambio', async () => {
    const employee = await createEmployee('perm-noshift');

    await editEmployeeService(employee.employeeId, editPayload({ can_operate_cash_register: false }), ownerId, PREVIEW_STORE_ID);

    expect((await employeeOf(employee.employeeId)).can_operate_cash_register).toBe(false);
  });

  it('quitar otro permiso de caja (movimientos) no cierra el turno', async () => {
    const employee = await createEmployee('perm-movements');
    const { shiftId } = await openShiftFor(employee, 'movimientos');

    await editEmployeeService(employee.employeeId, editPayload({ can_record_cash_movements: false }), ownerId, PREVIEW_STORE_ID);

    expect((await shiftOf(shiftId)).status).toBe(CashShiftStatus.OPEN);
  });
});

describe('apertura y baja a la vez: nunca queda un turno abierto de alguien dado de baja', () => {
  it('seis rondas: abrir vs quitar. Abrir termina bien (y la baja lo cierra) o con FORBIDDEN; la baja siempre termina bien', async () => {
    for (let round = 0; round < 6; round++) {
      const employee = await createEmployee(`race-remove-${round}`);
      const register = await createRegister(`Carrera baja ${round}`);

      const [openResult, removeResult] = await Promise.allSettled([
        openCashShiftService({ storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 1000 }, { userId: employee.userId, isOwner: false }),
        removeEmployee(employee),
      ]);

      const openOutcome = outcomeOf(openResult);
      expect({ round, removeOutcome: outcomeOf(removeResult) }).toEqual({ round, removeOutcome: 'ok' });
      expect({ round, openAllowed: openOutcome === 'ok' || openOutcome === CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN, openOutcome }).toEqual({
        round,
        openAllowed: true,
        openOutcome,
      });

      // The invariant: nobody removed has an open shift.
      expect(await openShiftCountOf(employee.userId)).toBe(0);
      expect((await employeeOf(employee.employeeId)).is_active).toBe(false);

      if (openResult.status === 'fulfilled') {
        // The opening won: the removal then closed that shift without a count.
        await expectClosedWithoutCount(openResult.value.shiftId, CashShiftCloseKind.AUTO_EMPLOYEE_DEACTIVATED, 1000);
      } else {
        expect(await prisma.cashShift.count({ where: { openedByUserId: employee.userId } })).toBe(0);
      }
    }
  });

  it('seis rondas: abrir vs quitar "Operar caja". Abrir termina bien (y la edición lo cierra) o con FORBIDDEN', async () => {
    for (let round = 0; round < 6; round++) {
      const employee = await createEmployee(`race-perm-${round}`);
      const register = await createRegister(`Carrera permiso ${round}`);

      const [openResult, editResult] = await Promise.allSettled([
        openCashShiftService({ storeId: PREVIEW_STORE_ID, branchId, registerId: register.id, countedCash: 1000 }, { userId: employee.userId, isOwner: false }),
        editEmployeeService(employee.employeeId, editPayload({ can_operate_cash_register: false }), ownerId, PREVIEW_STORE_ID),
      ]);

      const openOutcome = outcomeOf(openResult);
      expect({ round, editOutcome: outcomeOf(editResult) }).toEqual({ round, editOutcome: 'ok' });
      expect({ round, openAllowed: openOutcome === 'ok' || openOutcome === CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN, openOutcome }).toEqual({
        round,
        openAllowed: true,
        openOutcome,
      });

      expect(await openShiftCountOf(employee.userId)).toBe(0);
      expect((await employeeOf(employee.employeeId)).can_operate_cash_register).toBe(false);

      if (openResult.status === 'fulfilled') {
        await expectClosedWithoutCount(openResult.value.shiftId, CashShiftCloseKind.AUTO_PERMISSION_REMOVED, 1000);
      }
    }
  });

  it('cinco rondas: cerrar el turno (conteo) vs quitar al cajero. Sin deadlock; un solo cierre y la caja queda en el monto', async () => {
    for (let round = 0; round < 5; round++) {
      const employee = await createEmployee(`race-close-${round}`);
      const { register, shiftId } = await openShiftFor(employee, `cierre ${round}`);

      const [closeResult, removeResult] = await Promise.allSettled([
        closeCashShiftService({ shiftId, storeId: PREVIEW_STORE_ID, registerId: register.id, countedCash: 1000, withdrawal: 0 }, ownerActor()),
        removeEmployee(employee),
      ]);

      const closeOutcome = outcomeOf(closeResult);
      expect({ round, removeOutcome: outcomeOf(removeResult) }).toEqual({ round, removeOutcome: 'ok' });
      expect({
        round,
        closeAllowed: closeOutcome === 'ok' || closeOutcome === CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN,
        closeOutcome,
      }).toEqual({ round, closeAllowed: true, closeOutcome });

      const shift = await shiftOf(shiftId);
      expect(shift.status).toBe(CashShiftStatus.CLOSED);
      expect(shift.closeKind).toBe(closeOutcome === 'ok' ? CashShiftCloseKind.COUNTED : CashShiftCloseKind.AUTO_EMPLOYEE_DEACTIVATED);
      expect(Number((await prisma.cashRegister.findUniqueOrThrow({ where: { id: register.id } })).lastClosedCash)).toBe(1000);
      expect((await employeeOf(employee.employeeId)).is_active).toBe(false);
    }
  });
});

describe('aceptar una invitación siendo empleado activo (T27)', () => {
  it('alreadyMember, permisos intactos, y la invitación queda CANCELLED (sin acceptedAt)', async () => {
    const employee = await createEmployee('accept-active', { ...CASHIER_PERMISSIONS, can_create_orders: true });
    const before = await employeeOf(employee.employeeId);
    // The invitation would turn the cashier into a supervisor with full employee management.
    const invitation = await createInvitation(employee.email, { ...NO_PERMISSIONS, can_supervise_cash_registers: true, can_manage_employees: true });

    const error = await rejectionOf(acceptInvitationService(invitation.token, employee.userId, employee.email));

    expect(error).toBe(ALREADY_MEMBER);
    const after = await employeeOf(employee.employeeId);
    expect(after.is_active).toBe(true);
    expect(after.can_supervise_cash_registers).toBe(false);
    expect(after.can_manage_employees).toBe(false);
    expect(after.can_create_orders).toBe(true);
    expect(after.can_operate_cash_register).toBe(true);
    expect(after.hired_at.getTime()).toBe(before.hired_at.getTime());
    const row = await invitationOf(invitation.id);
    expect(row.status).toBe(StoreInvitationStatus.CANCELLED);
    expect(row.acceptedAt).toBeNull();
    expect(await prisma.storeEmployee.count({ where: { storeId: PREVIEW_STORE_ID, userId: employee.userId } })).toBe(1);
  });

  it('con el límite del plan justo, la invitación rechazada libera su lugar y el dueño puede invitar a otra persona', async () => {
    // FREE = 3 employees (active + pending) per store.
    await prisma.subscription.update({ where: { userId: ownerId }, data: { accountType: AccountType.FREE } });
    try {
      // Start from an empty team and no invitations, so the count is exactly the one below.
      await prisma.storeInvitation.deleteMany({ where: { storeId: PREVIEW_STORE_ID } });
      await prisma.storeEmployee.deleteMany({ where: { storeId: PREVIEW_STORE_ID } });
      const employee = await createEmployee('limit-active');
      await createEmployee('limit-filler'); // 2 active, so far
      const invitation = await createInvitation(employee.email); // + 1 pending = 3 = the limit
      const stillActiveBefore = await prisma.storeEmployee.count({ where: { storeId: PREVIEW_STORE_ID, is_active: true } });
      const pendingBefore = await prisma.storeInvitation.count({ where: { storeId: PREVIEW_STORE_ID, status: StoreInvitationStatus.PENDING } });
      expect(stillActiveBefore + pendingBefore).toBe(3);

      const invitePayload: InviteEmployeePayload = { email: `${EMAIL_PREFIX}new-person@test.com`, role: 'EMPLOYEE', ...CASHIER_PERMISSIONS };
      const limitError = await rejectionOf(sendInvitationService(PREVIEW_STORE_ID, 'Tienda', 'Dueño', ownerId, invitePayload));
      expect(limitError).toBe('errors.employees.limitReached.free');

      const acceptError = await rejectionOf(acceptInvitationService(invitation.token, employee.userId, employee.email));
      expect(acceptError).toBe(ALREADY_MEMBER);
      expect((await invitationOf(invitation.id)).status).toBe(StoreInvitationStatus.CANCELLED);

      const sent = await sendInvitationService(PREVIEW_STORE_ID, 'Tienda', 'Dueño', ownerId, invitePayload);
      expect(sent.status).toBe(StoreInvitationStatus.PENDING);
    } finally {
      await prisma.subscription.update({ where: { userId: ownerId }, data: { accountType: AccountType.ENTERPRISE } });
    }
  });
});

describe('aceptar una invitación siendo empleado inactivo o sin fila', () => {
  it('inactivo (lo quitaron): vuelve con los permisos de la invitación, misma fila, fired_at limpio, invitación ACCEPTED', async () => {
    const employee = await createEmployee('accept-inactive', { ...CASHIER_PERMISSIONS, can_view_reports: true });
    await removeEmployee(employee);
    expect((await employeeOf(employee.employeeId)).is_active).toBe(false);
    const invitation = await createInvitation(employee.email, { ...NO_PERMISSIONS, can_create_products: true, can_operate_cash_register: true });

    const result = await acceptInvitationService(invitation.token, employee.userId, employee.email);

    expect(result.id).toBe(employee.employeeId);
    const row = await employeeOf(employee.employeeId);
    expect(row.is_active).toBe(true);
    expect(row.fired_at).toBeNull();
    expect(row.can_create_products).toBe(true);
    expect(row.can_operate_cash_register).toBe(true);
    expect(row.can_view_reports).toBe(false); // the old permission does not come back
    expect(row.can_record_cash_movements).toBe(false); // the invitation's, not the old row's
    const accepted = await invitationOf(invitation.id);
    expect(accepted.status).toBe(StoreInvitationStatus.ACCEPTED);
    expect(accepted.acceptedAt).not.toBeNull();
  });

  it('nunca fue empleado: crea la fila con los permisos de la invitación y la deja ACCEPTED', async () => {
    const { userId, email } = await createUser('accept-new');
    const invitation = await createInvitation(email, { ...NO_PERMISSIONS, can_supervise_cash_registers: true });

    const result = await acceptInvitationService(invitation.token, userId, email);

    const row = await employeeOf(result.id);
    expect(row.is_active).toBe(true);
    expect(row.can_supervise_cash_registers).toBe(true);
    expect(row.can_operate_cash_register).toBe(false);
    expect((await invitationOf(invitation.id)).status).toBe(StoreInvitationStatus.ACCEPTED);
  });

  it('quitado y vuelto a invitar mientras tenía otra invitación pendiente: la nueva entra; la vieja, si se acepta después, es alreadyMember', async () => {
    const employee = await createEmployee('accept-twice');
    await removeEmployee(employee);
    const first = await createInvitation(employee.email, { ...NO_PERMISSIONS, can_view_reports: true });
    const second = await createInvitation(employee.email, { ...NO_PERMISSIONS, can_manage_stock: true });

    await acceptInvitationService(first.token, employee.userId, employee.email);
    const error = await rejectionOf(acceptInvitationService(second.token, employee.userId, employee.email));

    expect(error).toBe(ALREADY_MEMBER);
    const row = await employeeOf(employee.employeeId);
    expect(row.can_view_reports).toBe(true);
    expect(row.can_manage_stock).toBe(false);
    expect((await invitationOf(first.id)).status).toBe(StoreInvitationStatus.ACCEPTED);
    expect((await invitationOf(second.id)).status).toBe(StoreInvitationStatus.CANCELLED);
  });
});

describe('carreras de aceptación', () => {
  it('dos invitaciones PENDING al mismo mail de alguien que nunca fue empleado, aceptadas a la vez: una entra, la otra es alreadyMember y queda CANCELLED', async () => {
    for (let round = 0; round < 4; round++) {
      const { userId, email } = await createUser(`race-two-${round}`);
      // Different permissions, to know which one got in.
      const inviteA = await createInvitation(email, { ...NO_PERMISSIONS, can_view_reports: true });
      const inviteB = await createInvitation(email, { ...NO_PERMISSIONS, can_manage_stock: true });

      const [resultA, resultB] = await Promise.allSettled([
        acceptInvitationService(inviteA.token, userId, email),
        acceptInvitationService(inviteB.token, userId, email),
      ]);

      const outcomes = [outcomeOf(resultA), outcomeOf(resultB)];
      expect({ round, outcomes: [...outcomes].sort() }).toEqual({ round, outcomes: [ALREADY_MEMBER, 'ok'] });

      const winner = resultA.status === 'fulfilled' ? { invite: inviteA, loser: inviteB } : { invite: inviteB, loser: inviteA };
      const rows = await prisma.storeEmployee.findMany({ where: { storeId: PREVIEW_STORE_ID, userId } });
      expect(rows).toHaveLength(1);
      expect(rows[0].is_active).toBe(true);
      // The permissions are the ones of the invitation that got in.
      expect(rows[0].can_view_reports).toBe(winner.invite.id === inviteA.id);
      expect(rows[0].can_manage_stock).toBe(winner.invite.id === inviteB.id);
      expect((await invitationOf(winner.invite.id)).status).toBe(StoreInvitationStatus.ACCEPTED);
      expect((await invitationOf(winner.loser.id)).status).toBe(StoreInvitationStatus.CANCELLED);
    }
  });

  it('la misma invitación aceptada dos veces a la vez: termina ACCEPTED y una sola fila de empleado; la cancelación no la pisa', async () => {
    for (let round = 0; round < 4; round++) {
      const { userId, email } = await createUser(`race-same-${round}`);
      const invitation = await createInvitation(email, { ...NO_PERMISSIONS, can_view_reports: true });

      const results = await Promise.allSettled([
        acceptInvitationService(invitation.token, userId, email),
        acceptInvitationService(invitation.token, userId, email),
      ]);

      const outcomes = results.map(outcomeOf);
      expect({ round, wins: outcomes.filter((outcome) => outcome === 'ok').length }).toEqual({ round, wins: 1 });
      // The loser is told it is already a member, or (if it read the invitation after the first commit) that it was already processed.
      const loser = outcomes.find((outcome) => outcome !== 'ok');
      expect([ALREADY_MEMBER, 'errors.employees.invitationAlreadyProcessed']).toContain(loser ?? '');

      const row = await invitationOf(invitation.id);
      expect(row.status).toBe(StoreInvitationStatus.ACCEPTED);
      expect(row.acceptedAt).not.toBeNull();
      const employees = await prisma.storeEmployee.findMany({ where: { storeId: PREVIEW_STORE_ID, userId } });
      expect(employees).toHaveLength(1);
      expect(employees[0].is_active).toBe(true);
      expect(employees[0].can_view_reports).toBe(true);
    }
  });

  it('aceptar mientras lo quitan: o entra y queda activo, o se queda inactivo y rechaza; nunca una fila a medias', async () => {
    for (let round = 0; round < 4; round++) {
      const employee = await createEmployee(`race-accept-remove-${round}`);
      await removeEmployee(employee);
      const invitation = await createInvitation(employee.email, { ...NO_PERMISSIONS, can_view_reports: true });
      // Reactivate through the invitation while someone else removes the (already inactive) row again.
      const [acceptResult, removeResult] = await Promise.allSettled([
        acceptInvitationService(invitation.token, employee.userId, employee.email),
        removeEmployee(employee),
      ]);

      expect({ round, accept: outcomeOf(acceptResult) }).toEqual({ round, accept: 'ok' });
      expect({ round, remove: outcomeOf(removeResult) }).toEqual({ round, remove: 'ok' });
      const row = await employeeOf(employee.employeeId);
      // Either order leaves a coherent row: active with fired_at cleared, or inactive with fired_at set.
      expect(row.is_active === (row.fired_at === null)).toBe(true);
      expect(await openShiftCountOf(employee.userId)).toBe(0);
    }
  });
});
