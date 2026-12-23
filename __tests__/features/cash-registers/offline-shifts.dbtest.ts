/**
 * Turnos sin conexión — contra la base de pruebas (spec §4.16, §8; tasks.md etapa 19)
 *
 * Llama a los servicios reales (mismo patrón que `open-cash-shift.dbtest.ts`): `requireAuth` y
 * `requireStoreAccessForAction` piden el contexto de una request de Next y no se ejercitan acá.
 *
 * - Apertura sin conexión: repetida (idempotente), dos subidas de la misma a la vez, choque por caja y
 *   por persona (`CONFLICT`, sin ocupar la caja ni contar como el turno de la persona, con aviso),
 *   dos cajeros abriendo la misma caja a la vez, "Sin cajas" al llegar (`applied: false`), hora del
 *   dispositivo recortada a ahora.
 * - Movimiento sin conexión: duplicado (una fila), tardío con su ajuste y sin duplicar al subirlo dos
 *   veces, hecho después del cierre (rechazo, nada escrito), en un `CONFLICT` sin cerrar.
 * - Cierre sin conexión: `closedAt` acotado por `openedAt` y por ahora, reintento sin escribir de
 *   nuevo, `closedElsewhere` cuando un supervisor ya lo cerró desde Cajas (sin pisar su conteo), y el
 *   cierre de un `CONFLICT` (en línea y desde la cola) que no toca `lastClosedCash`.
 * - Un `CONFLICT` sin cerrar frena archivar la sucursal, cerrar la tienda, pasar a "Sin cajas" y
 *   archivar la caja; cerrado, ya no.
 * - Reembolso de MP sobre un `CONFLICT` cerrado deja su ajuste; sin cerrar, no.
 * - `CONFLICT` cerrado en el historial y en las diferencias del balance; sin cerrar, en ninguno.
 * - Corregir conteo y anular movimiento en un `CONFLICT`.
 * - `isOwnCashShiftClosedByReferenceData` (lo que responde `getMyCashShiftAction` con
 *   `localClientReferenceId`): propio cerrado, propio abierto, de otra persona, de otra tienda,
 *   desconocido.
 *
 * La tienda usa el id de `CASH_REGISTERS_PREVIEW_STORE_IDS[0]` (la bandera, §4.18), como los demás
 * dbtests de cajas; la segunda tienda tiene un id propio. Todo se limpia filtrando por el mail del
 * dueño. La siembra va en el `beforeAll` de primer nivel y no hay describes anidados (en bun 1.2.2 un
 * describe anidado corre antes que los tests de su padre). Cada caso empieza con `resetShifts()` en
 * su propio cuerpo: nada de consultas en un `afterEach` asíncrono. Los errores esperados, con
 * try/catch (`rejectionOf`), nunca `expect().rejects` contra la base.
 *
 * Crea y borra filas reales: corre solo con `bun run test:db` (agent-os/test-database.md).
 */

import { AccountType, Prisma } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, mock, setDefaultTimeout } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import type { CashShiftActor } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

// Every cash event, so the tests can check the OFFLINE_OPEN_CONFLICT and LATE_ADJUSTMENT notices
let events: Array<Record<string, unknown>> = [];
mock.module('@/features/cash-registers/services/notify-cash-event.service', () => ({
  notifyCashEvent: (event: Record<string, unknown>) => {
    events.push(event);
  },
}));
// Nothing in these paths may send a real mail
mock.module('@/features/global/services/email.service', () => ({ sendEmail: async () => ({}) }));

const { openCashShiftService, openOfflineCashShiftService } = await import('@/features/cash-registers/services/open-cash-shift.service');
const { closeCashShiftService, closeOfflineCashShiftService } = await import('@/features/cash-registers/services/close-cash-shift.service');
const { createOfflineCashMovementService } = await import('@/features/cash-registers/services/create-cash-movement.service');
const { voidCashMovementService } = await import('@/features/cash-registers/services/void-cash-movement.service');
const { correctCashShiftCountService } = await import('@/features/cash-registers/services/correct-cash-shift-count.service');
const { archiveCashRegisterService } = await import('@/features/cash-registers/services/archive-cash-register.service');
const { updateStoreCashSettingsService } = await import('@/features/cash-registers/services/update-store-cash-settings.service');
const { listOpenableRegistersData } = await import('@/features/cash-registers/data/list-openable-registers.data');
const { listCashShiftsData } = await import('@/features/cash-registers/data/list-cash-shifts.data');
const { getBalanceShiftDifferencesData } = await import('@/features/cash-registers/data/balance/get-balance-shift-differences.data');
const { listUnclosedConflictCashShiftsData } = await import('@/features/cash-registers/data/list-unclosed-conflict-cash-shifts.data');
const { recordMpReversalAdjustmentData } = await import('@/features/cash-registers/data/record-mp-reversal-adjustment.data');
const { isOwnCashShiftClosedByReferenceData } = await import('@/features/cash-registers/data/is-own-cash-shift-closed-by-reference.data');
const { deleteBranchService } = await import('@/features/stores/services/delete-branch.service');
const { deleteStoreService } = await import('@/features/stores/services/delete-store.service');

setDefaultTimeout(120000);

const OWNER_EMAIL = 'offline-shifts-owner@test.com';
const EMPLOYEE_EMAILS = {
  cashierA: 'offline-shifts-cashier-a@test.com',
  cashierB: 'offline-shifts-cashier-b@test.com',
  supervisor: 'offline-shifts-supervisor@test.com',
} as const;
type EmployeeKey = keyof typeof EMPLOYEE_EMAILS;

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const ERR_BRANCH_OPEN_SHIFTS = 'errors.branch.hasOpenCashShifts';
const ERR_STORE_OPEN_SHIFTS = 'errors.store.hasOpenCashShifts';

let ownerId: string;
const userIds = {} as Record<EmployeeKey, string>;
let mainBranchId: string;
let northBranchId: string;
let otherStoreId: string;
let registerCounter = 0;
let saleNumber = 500;

const ownStores = { store: { owner: { email: OWNER_EMAIL } } };

async function cleanup() {
  const orderWhere = { order: ownStores };
  await prisma.orderEvent.deleteMany({ where: orderWhere });
  await prisma.orderRefund.deleteMany({ where: orderWhere });
  await prisma.orderPayment.deleteMany({ where: orderWhere });
  await prisma.order.deleteMany({ where: ownStores });
  await prisma.cashSupplierPayment.deleteMany({ where: ownStores });
  await prisma.cashMovement.deleteMany({ where: ownStores });
  // Cascades to method totals, adjustments and count corrections
  await prisma.cashShift.deleteMany({ where: ownStores });
  await prisma.cashRegister.deleteMany({ where: ownStores });
  await prisma.storeCashSettings.deleteMany({ where: ownStores });
  await prisma.storeEmployee.deleteMany({ where: ownStores });
  await prisma.activityLog.deleteMany({ where: ownStores });
  await prisma.branch.updateMany({ where: ownStores, data: { stockMovedToBranchId: null } });
  await prisma.branch.deleteMany({ where: ownStores });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, ...Object.values(EMPLOYEE_EMAILS)] } } });
}

/** At the start of each case: no orders, movements, shifts nor registers left, and the store back in "Opcional". */
async function resetShifts() {
  const orderWhere = { order: ownStores };
  await prisma.orderRefund.deleteMany({ where: orderWhere });
  await prisma.orderPayment.deleteMany({ where: orderWhere });
  await prisma.order.deleteMany({ where: ownStores });
  await prisma.cashMovement.deleteMany({ where: ownStores });
  await prisma.cashShift.deleteMany({ where: ownStores });
  await prisma.cashRegister.deleteMany({ where: ownStores });
  await prisma.storeCashSettings.updateMany({ where: { storeId: STORE_ID }, data: { mode: 'OPTIONAL' } });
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

async function createRegister(branchId = mainBranchId, lastClosedCash = 0) {
  registerCounter += 1;
  return prisma.cashRegister.create({ data: { storeId: STORE_ID, branchId, name: `Caja ${registerCounter}`, lastClosedCash } });
}

const employee = (key: EmployeeKey) => ({ userId: userIds[key], isOwner: false });

function actor(key: EmployeeKey): CashShiftActor {
  return { userId: userIds[key], isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: key === 'supervisor' };
}

/** An offline opening of `key` on `registerId`, at the device time `openedAt`. */
function openOffline(key: EmployeeKey, registerId: string, clientReferenceId = crypto.randomUUID(), openedAt = new Date(), branchId = mainBranchId) {
  return openOfflineCashShiftService(
    { storeId: STORE_ID, branchId, registerId, countedCash: 0, clientReferenceId, openedAt },
    employee(key),
  );
}

/** An online opening (the register holds 0, so no reason is asked). */
function openOnline(key: EmployeeKey, registerId: string, branchId = mainBranchId) {
  return openCashShiftService({ storeId: STORE_ID, branchId, registerId, countedCash: 0 }, employee(key));
}

/** The online close from the cash-registers screen, by the supervisor. */
function closeOnlineBySupervisor(shiftId: string, registerId: string, countedCash = 0) {
  return closeCashShiftService(
    { storeId: STORE_ID, shiftId, registerId, countedCash, differenceReason: 'cerrado desde Cajas', withdrawal: 0 },
    actor('supervisor'),
  );
}

function closeOffline(key: EmployeeKey, shiftId: string, registerId: string, closedAt = new Date(), countedCash = 0, withdrawal = 0) {
  return closeOfflineCashShiftService({ storeId: STORE_ID, shiftId, registerId, countedCash, withdrawal, closedAt }, actor(key));
}

function movementOffline(key: EmployeeKey, shiftId: string, createdAt: Date, amount = 100) {
  return createOfflineCashMovementService(
    { storeId: STORE_ID, shiftId, type: 'EXPENSE', category: 'OTHER_EXPENSE', amount, reason: 'Hielo', createdAt },
    actor(key),
  );
}

const shiftOf = (id: string) => prisma.cashShift.findUniqueOrThrow({ where: { id } });
const registerOf = (id: string) => prisma.cashRegister.findUniqueOrThrow({ where: { id } });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** An unclosed CONFLICT shift written directly, with no OPEN shift in the store (blockers only). */
async function createUnclosedConflict(registerId: string, branchId: string) {
  return prisma.cashShift.create({
    data: {
      storeId: STORE_ID,
      branchId,
      registerId,
      openedByUserId: userIds.cashierA,
      openingExpectedCash: 0,
      openingCountedCash: 0,
      status: 'CONFLICT',
      clientReferenceId: crypto.randomUUID(),
    },
  });
}

/** A CONFLICT of cashier B on a register cashier A already has (the real path: A online, B offline). */
async function conflictScenario() {
  const register = await createRegister();
  const normal = await openOnline('cashierA', register.id);
  const conflict = await openOffline('cashierB', register.id);
  expect(conflict.conflict).toBe(true);
  return { register, normalShiftId: normal.shiftId, conflictShiftId: conflict.shiftId! };
}

beforeAll(async () => {
  await cleanup();

  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'offlineshiftsowner', supabaseId: 'offline-shifts-owner' } });
  ownerId = owner.id;
  // ENTERPRISE: many registers per branch, so no case runs into the plan limit
  await prisma.subscription.create({ data: { userId: ownerId, accountType: AccountType.ENTERPRISE } });

  await prisma.store.create({ data: { id: STORE_ID, name: 'Offline Shifts Store', subdomain: 'offline-shifts-test-store', ownerId } });
  mainBranchId = (await prisma.branch.create({ data: { name: 'Principal', storeId: STORE_ID, isMain: true } })).id;
  northBranchId = (await prisma.branch.create({ data: { name: 'Norte', storeId: STORE_ID, isMain: false } })).id;
  await prisma.storeCashSettings.create({ data: { storeId: STORE_ID, mode: 'OPTIONAL', closeTolerance: 0, blindClose: false } });

  const other = await prisma.store.create({ data: { name: 'Offline Shifts Other Store', subdomain: 'offline-shifts-other-store', ownerId } });
  otherStoreId = other.id;
  await prisma.branch.create({ data: { name: 'Principal', storeId: other.id, isMain: true } });

  for (const key of Object.keys(EMPLOYEE_EMAILS) as EmployeeKey[]) {
    const user = await prisma.user.create({ data: { email: EMPLOYEE_EMAILS[key], username: `offlineshifts${key}`, supabaseId: `offline-shifts-${key}` } });
    userIds[key] = user.id;
  }
  await prisma.storeEmployee.createMany({
    data: [
      { storeId: STORE_ID, userId: userIds.cashierA, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true },
      { storeId: STORE_ID, userId: userIds.cashierB, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true },
      { storeId: STORE_ID, userId: userIds.supervisor, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true, can_supervise_cash_registers: true },
    ],
  });
});

afterAll(async () => {
  await cleanup();
});

describe('apertura sin conexión', () => {
  it('repetida con la misma referencia: un solo turno, la misma respuesta, un solo aviso de apertura', async () => {
    await resetShifts();
    const register = await createRegister();
    const reference = crypto.randomUUID();

    const first = await openOffline('cashierA', register.id, reference);
    const second = await openOffline('cashierA', register.id, reference);

    expect(first).toEqual({ applied: true, shiftId: expect.any(String), conflict: false });
    expect(second).toEqual(first);
    expect(await prisma.cashShift.count({ where: { storeId: STORE_ID, clientReferenceId: reference } })).toBe(1);
    expect((await shiftOf(first.shiftId!)).status).toBe('OPEN');
    expect(events.filter((event) => event.kind === 'SHIFT_OPENED')).toHaveLength(1);
  });

  it('la misma apertura subida dos veces a la vez: las dos responden el mismo turno y hay una sola fila', async () => {
    await resetShifts();
    const register = await createRegister();
    const reference = crypto.randomUUID();

    const results = await Promise.allSettled([openOffline('cashierA', register.id, reference), openOffline('cashierA', register.id, reference)]);

    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled']);
    const [a, b] = results.map((result) => (result as PromiseFulfilledResult<{ shiftId: string | null }>).value);
    expect(a.shiftId).toBe(b.shiftId);
    expect(await prisma.cashShift.count({ where: { storeId: STORE_ID, clientReferenceId: reference } })).toBe(1);
  });

  it('choque por caja: la segunda queda CONFLICT, sin "pase de caja", no ocupa la caja ni toca su efectivo, y avisa', async () => {
    await resetShifts();
    const register = await createRegister(mainBranchId, 0);
    const normal = await openOnline('cashierA', register.id);

    const result = await openOffline('cashierB', register.id);

    expect(result.applied).toBe(true);
    expect(result.conflict).toBe(true);
    const conflict = await shiftOf(result.shiftId!);
    expect(conflict.status).toBe('CONFLICT');
    expect(conflict.previousShiftId).toBeNull();
    expect((await shiftOf(normal.shiftId)).status).toBe('OPEN');
    expect(Number((await registerOf(register.id)).lastClosedCash)).toBe(0);
    expect(events).toContainEqual(expect.objectContaining({ kind: 'OFFLINE_OPEN_CONFLICT', shiftId: result.shiftId, actorUserId: userIds.cashierB }));
    // The CONFLICT does not count as B's open shift: B opens another register online
    const other = await createRegister();
    const opened = await openOnline('cashierB', other.id);
    expect((await shiftOf(opened.shiftId)).status).toBe('OPEN');
    // And it is listed for the supervisor to close
    expect((await listUnclosedConflictCashShiftsData(STORE_ID)).map((row) => row.id)).toEqual([result.shiftId!]);
  });

  it('choque por persona: quien ya tiene un turno abierto abre otra caja sin conexión → CONFLICT, y esa caja sigue libre', async () => {
    await resetShifts();
    const registerOne = await createRegister();
    const registerTwo = await createRegister();
    await openOnline('cashierA', registerOne.id);

    const result = await openOffline('cashierA', registerTwo.id);

    expect(result.conflict).toBe(true);
    expect((await shiftOf(result.shiftId!)).status).toBe('CONFLICT');
    const openable = await listOpenableRegistersData(STORE_ID, mainBranchId);
    expect(openable.find((row) => row.id === registerTwo.id)?.status).toBe('FREE');
    expect(events.filter((event) => event.kind === 'OFFLINE_OPEN_CONFLICT')).toHaveLength(1);
  });

  it('dos cajeros abren la misma caja sin conexión y suben a la vez: uno queda OPEN y el otro CONFLICT', async () => {
    await resetShifts();
    const register = await createRegister();

    const results = await Promise.allSettled([openOffline('cashierA', register.id), openOffline('cashierB', register.id)]);

    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled']);
    const statuses = (await prisma.cashShift.findMany({ where: { registerId: register.id }, select: { status: true } })).map((s) => s.status).sort();
    expect(statuses).toEqual(['CONFLICT', 'OPEN']);
  });

  it('"Sin cajas" al llegar: no se registra (applied: false, sin error)', async () => {
    await resetShifts();
    const register = await createRegister();
    await prisma.storeCashSettings.update({ where: { storeId: STORE_ID }, data: { mode: 'DISABLED' } });

    const reference = crypto.randomUUID();
    const result = await openOffline('cashierA', register.id, reference);

    expect(result).toEqual({ applied: false, shiftId: null, conflict: false });
    expect(await prisma.cashShift.count({ where: { storeId: STORE_ID, clientReferenceId: reference } })).toBe(0);
    expect(events).toHaveLength(0);
  });

  it('la hora del dispositivo queda como apertura; una hora en el futuro se recorta a ahora', async () => {
    await resetShifts();
    const past = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const pastShift = await openOffline('cashierA', (await createRegister()).id, crypto.randomUUID(), past);
    expect((await shiftOf(pastShift.shiftId!)).openedAt.getTime()).toBe(past.getTime());

    const before = Date.now();
    const futureShift = await openOffline('cashierB', (await createRegister()).id, crypto.randomUUID(), new Date(Date.now() + 60 * 60 * 1000));
    const openedAt = (await shiftOf(futureShift.shiftId!)).openedAt.getTime();
    expect(openedAt).toBeGreaterThanOrEqual(before - 1000);
    expect(openedAt).toBeLessThanOrEqual(Date.now());
  });
});

describe('movimiento sin conexión', () => {
  it('el mismo movimiento subido dos veces: una sola fila', async () => {
    await resetShifts();
    const register = await createRegister();
    const shift = await openOnline('cashierA', register.id);
    const createdAt = new Date();

    const first = await movementOffline('cashierA', shift.shiftId, createdAt);
    const second = await movementOffline('cashierA', shift.shiftId, createdAt);

    expect(first).toEqual({ applied: true, shiftId: shift.shiftId, conflict: false });
    expect(second).toEqual(first);
    expect(await prisma.cashMovement.count({ where: { shiftId: shift.shiftId } })).toBe(1);
    expect(events.filter((event) => event.kind === 'MOVEMENT_CREATED')).toHaveLength(1);
  });

  it('tardío (hecho antes de un cierre que llegó primero): queda en ese turno con un ajuste, y subirlo otra vez no duplica nada', async () => {
    await resetShifts();
    const register = await createRegister();
    const shift = await openOnline('cashierA', register.id);
    const madeAt = new Date();
    await sleep(30);
    await closeOnlineBySupervisor(shift.shiftId, register.id);

    const first = await movementOffline('cashierA', shift.shiftId, madeAt, 250);
    const second = await movementOffline('cashierA', shift.shiftId, madeAt, 250);

    expect(first.applied).toBe(true);
    expect(second.applied).toBe(true);
    const movements = await prisma.cashMovement.findMany({ where: { shiftId: shift.shiftId, category: 'OTHER_EXPENSE' } });
    expect(movements).toHaveLength(1);
    expect(movements[0].recordedAfterReveal).toBe(false);
    expect(movements[0].createdAt.getTime()).toBe(madeAt.getTime());
    const adjustments = await prisma.cashShiftAdjustment.findMany({ where: { shiftId: shift.shiftId } });
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0]).toMatchObject({ kind: 'LATE_OFFLINE_SALE', method: 'CASH', cashMovementId: movements[0].id, orderId: null });
    // An expense lowers the expected cash
    expect(Number(adjustments[0].amount)).toBe(-250);
    expect(events.filter((event) => event.kind === 'LATE_ADJUSTMENT')).toHaveLength(1);
    expect(events.find((event) => event.kind === 'LATE_ADJUSTMENT')).toMatchObject({ adjustmentKind: 'LATE_OFFLINE_MOVEMENT' });
  });

  it('hecho después del cierre: CASH_SHIFT_NOT_OPEN (a revisión) y nada escrito', async () => {
    await resetShifts();
    const register = await createRegister();
    const shift = await openOnline('cashierA', register.id);
    await closeOnlineBySupervisor(shift.shiftId, register.id);

    const error = await rejectionOf(movementOffline('cashierA', shift.shiftId, new Date(Date.now() + 60 * 1000)));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);
    expect(await prisma.cashMovement.count({ where: { shiftId: shift.shiftId, category: 'OTHER_EXPENSE' } })).toBe(0);
    expect(await prisma.cashShiftAdjustment.count({ where: { shiftId: shift.shiftId } })).toBe(0);
  });

  it('en un CONFLICT sin cerrar: va a ese turno, sin ajuste', async () => {
    await resetShifts();
    const { conflictShiftId } = await conflictScenario();

    const result = await movementOffline('cashierB', conflictShiftId, new Date());

    expect(result).toEqual({ applied: true, shiftId: conflictShiftId, conflict: true });
    expect(await prisma.cashMovement.count({ where: { shiftId: conflictShiftId } })).toBe(1);
    expect(await prisma.cashShiftAdjustment.count({ where: { shiftId: conflictShiftId } })).toBe(0);
  });
});

describe('cierre sin conexión', () => {
  it('cierra con la hora del dispositivo, calcula la diferencia, registra el retiro y deja lo que quedó en la caja', async () => {
    await resetShifts();
    const register = await createRegister();
    const shift = await openOnline('cashierA', register.id);
    const closedAt = new Date(Date.now() - 1000);

    const result = await closeOffline('cashierA', shift.shiftId, register.id, closedAt, 900, 400);

    expect(result).toEqual({ applied: true, shiftId: shift.shiftId, conflict: false });
    const closed = await shiftOf(shift.shiftId);
    expect(closed.status).toBe('CLOSED');
    expect(closed.closedAt?.getTime()).toBe(Math.max(closedAt.getTime(), closed.openedAt.getTime()));
    expect(Number(closed.closingDifference)).toBe(900);
    expect(Number((await registerOf(register.id)).lastClosedCash)).toBe(500);
    expect(await prisma.cashMovement.count({ where: { shiftId: shift.shiftId, category: 'CLOSING_WITHDRAWAL' } })).toBe(1);
    // The difference is past the tolerance: the owner hears about it as with any close
    expect(events).toContainEqual(expect.objectContaining({ kind: 'SHIFT_CLOSED', shiftId: shift.shiftId, difference: 900 }));
  });

  it('closedAt acotado: un reloj atrasado nunca cierra antes de la apertura; uno adelantado, nunca después de ahora', async () => {
    await resetShifts();
    const registerOne = await createRegister();
    const openedAt = new Date(Date.now() - 60 * 60 * 1000);
    const early = await openOffline('cashierA', registerOne.id, crypto.randomUUID(), openedAt);
    await closeOffline('cashierA', early.shiftId!, registerOne.id, new Date(openedAt.getTime() - 60 * 60 * 1000));
    expect((await shiftOf(early.shiftId!)).closedAt?.getTime()).toBe(openedAt.getTime());

    const registerTwo = await createRegister();
    const late = await openOnline('cashierB', registerTwo.id);
    await closeOffline('cashierB', late.shiftId, registerTwo.id, new Date(Date.now() + 60 * 60 * 1000));
    expect((await shiftOf(late.shiftId)).closedAt!.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('el mismo cierre subido otra vez (respuesta perdida): applied, sin closedElsewhere y sin escribir de nuevo', async () => {
    await resetShifts();
    const register = await createRegister();
    const shift = await openOnline('cashierA', register.id);
    await closeOffline('cashierA', shift.shiftId, register.id, new Date(), 300, 100);

    const again = await closeOffline('cashierA', shift.shiftId, register.id, new Date(), 999, 0);

    expect(again).toEqual({ applied: true, shiftId: shift.shiftId, conflict: false, closedElsewhere: false });
    expect(Number((await shiftOf(shift.shiftId)).closingCountedCash)).toBe(300);
    expect(await prisma.cashMovement.count({ where: { shiftId: shift.shiftId, category: 'CLOSING_WITHDRAWAL' } })).toBe(1);
    expect(await prisma.cashShiftMethodTotal.count({ where: { shiftId: shift.shiftId } })).toBeGreaterThan(0);
  });

  it('un supervisor cierra desde Cajas un CONFLICT: sigue CONFLICT y no toca lastClosedCash; el cierre encolado después responde closedElsewhere sin pisarlo', async () => {
    await resetShifts();
    const { register, normalShiftId, conflictShiftId } = await conflictScenario();
    const before = Number((await registerOf(register.id)).lastClosedCash);

    await closeOnlineBySupervisor(conflictShiftId, register.id, 700);

    const closed = await shiftOf(conflictShiftId);
    expect(closed.status).toBe('CONFLICT');
    expect(closed.closedAt).not.toBeNull();
    expect(closed.closedByUserId).toBe(userIds.supervisor);
    expect(Number((await registerOf(register.id)).lastClosedCash)).toBe(before);
    expect((await shiftOf(normalShiftId)).status).toBe('OPEN');
    expect(await listUnclosedConflictCashShiftsData(STORE_ID)).toEqual([]);

    const queued = await closeOffline('cashierB', conflictShiftId, register.id, new Date(), 1234, 200);

    expect(queued).toEqual({ applied: true, shiftId: conflictShiftId, conflict: true, closedElsewhere: true });
    const after = await shiftOf(conflictShiftId);
    expect(Number(after.closingCountedCash)).toBe(700);
    expect(after.closedByUserId).toBe(userIds.supervisor);
    expect(await prisma.cashMovement.count({ where: { shiftId: conflictShiftId, category: 'CLOSING_WITHDRAWAL' } })).toBe(0);
  });

  it('el cajero cierra su CONFLICT desde la cola: sigue CONFLICT, el retiro queda en ese turno y la caja no cambia', async () => {
    await resetShifts();
    const { register, normalShiftId, conflictShiftId } = await conflictScenario();

    const result = await closeOffline('cashierB', conflictShiftId, register.id, new Date(), 800, 300);

    expect(result).toEqual({ applied: true, shiftId: conflictShiftId, conflict: true });
    const closed = await shiftOf(conflictShiftId);
    expect(closed.status).toBe('CONFLICT');
    expect(closed.closedAt).not.toBeNull();
    expect(Number(closed.leftInRegister)).toBe(500);
    expect(Number((await registerOf(register.id)).lastClosedCash)).toBe(0);
    expect(await prisma.cashMovement.count({ where: { shiftId: conflictShiftId, category: 'CLOSING_WITHDRAWAL' } })).toBe(1);
    // The normal shift of the register is untouched and closes as always, setting the register
    await closeOnlineBySupervisor(normalShiftId, register.id, 50);
    expect(Number((await registerOf(register.id)).lastClosedCash)).toBe(50);
  });
});

describe('un CONFLICT sin cerrar frena como un turno abierto (decisión 2 de Horacio)', () => {
  it('archivar la sucursal, cerrar la tienda, pasar a "Sin cajas" y archivar la caja se rechazan; cerrado, "Sin cajas" y archivar la caja pasan', async () => {
    await resetShifts();
    const register = await createRegister(northBranchId, 0);
    await createRegister(northBranchId, 0); // archiving needs another active register in the branch
    const conflict = await createUnclosedConflict(register.id, northBranchId);

    expect(await rejectionOf(deleteBranchService(northBranchId, STORE_ID, ownerId))).toBe(ERR_BRANCH_OPEN_SHIFTS);
    expect(await rejectionOf(deleteStoreService(STORE_ID, ownerId))).toBe(ERR_STORE_OPEN_SHIFTS);
    expect(
      await rejectionOf(
        updateStoreCashSettingsService(
          { storeId: STORE_ID, mode: 'DISABLED', closeTolerance: 0, blindClose: false, largeExpenseThreshold: null },
          { userId: ownerId },
        ),
      ),
    ).toBe(CASH_REGISTERS_ERROR_MESSAGES.SETTINGS_OPEN_SHIFTS);
    expect(
      await rejectionOf(archiveCashRegisterService({ registerId: register.id, storeId: STORE_ID, branchId: northBranchId }, { userId: ownerId })),
    ).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_HAS_OPEN_SHIFT);
    expect((await prisma.store.findUniqueOrThrow({ where: { id: STORE_ID } })).deletedAt).toBeNull();
    expect((await prisma.branch.findUniqueOrThrow({ where: { id: northBranchId } })).deletedAt).toBeNull();

    // Closed (from Cajas), it no longer blocks
    await closeOnlineBySupervisor(conflict.id, register.id, 0);
    await archiveCashRegisterService({ registerId: register.id, storeId: STORE_ID, branchId: northBranchId }, { userId: ownerId });
    expect((await registerOf(register.id)).deletedAt).not.toBeNull();
    await updateStoreCashSettingsService(
      { storeId: STORE_ID, mode: 'DISABLED', closeTolerance: 0, blindClose: false, largeExpenseThreshold: null },
      { userId: ownerId },
    );
    expect((await prisma.storeCashSettings.findUniqueOrThrow({ where: { storeId: STORE_ID } })).mode).toBe('DISABLED');
  });
});

describe('reembolso de MP sobre un CONFLICT (decisión 3 de Horacio)', () => {
  async function mpRefundOn(shiftId: string) {
    saleNumber += 1;
    const order = await prisma.order.create({
      data: {
        storeId: STORE_ID,
        branchId: mainBranchId,
        channel: 'POS',
        saleNumber,
        userId: ownerId,
        subtotal: new Prisma.Decimal(300),
        total: new Prisma.Decimal(300),
        paidTotal: new Prisma.Decimal(300),
        paymentStatus: 'PAID',
      },
    });
    const payment = await prisma.orderPayment.create({
      data: {
        orderId: order.id,
        method: 'MERCADOPAGO',
        provider: 'MERCADOPAGO',
        status: 'CAPTURED',
        amount: new Prisma.Decimal(300),
        paidAt: new Date(),
        mpPaymentId: `offline-shifts-mp-${saleNumber}-${Date.now()}`,
        mpStatus: 'approved',
        cashShiftId: shiftId,
      },
    });
    return prisma.orderRefund.create({
      data: { orderId: order.id, orderPaymentId: payment.id, amount: new Prisma.Decimal(300), status: 'SUCCEEDED', processedAt: new Date() },
    });
  }

  it('sin cerrar no escribe nada; cerrado deja un ajuste MP_REVERSAL (una sola vez)', async () => {
    await resetShifts();
    const { register, conflictShiftId } = await conflictScenario();

    const whileOpen = await mpRefundOn(conflictShiftId);
    const notWritten = await prisma.$transaction((tx) => recordMpReversalAdjustmentData(tx, whileOpen.id));
    expect(notWritten.wrote).toBe(false);

    await closeOffline('cashierB', conflictShiftId, register.id);
    const afterClose = await mpRefundOn(conflictShiftId);
    const written = await prisma.$transaction((tx) => recordMpReversalAdjustmentData(tx, afterClose.id));
    const again = await prisma.$transaction((tx) => recordMpReversalAdjustmentData(tx, afterClose.id));

    expect(written).toEqual({ wrote: true, shiftId: conflictShiftId });
    expect(again.wrote).toBe(false);
    const adjustments = await prisma.cashShiftAdjustment.findMany({ where: { shiftId: conflictShiftId, kind: 'MP_REVERSAL' } });
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0].orderRefundId).toBe(afterClose.id);
    expect(Number(adjustments[0].amount)).toBe(-300);
  });
});

describe('CONFLICT cerrado en el historial y en las diferencias del balance (revisión 2, hallazgo 2)', () => {
  it('cerrado aparece en los dos, marcado; sin cerrar, en ninguno', async () => {
    await resetShifts();
    const { register, normalShiftId, conflictShiftId } = await conflictScenario();
    const query = { storeId: STORE_ID, search: null, searchCashierUserIds: [], branchId: null, registerId: null, cashierUserId: null, closedFrom: null, closedTo: null, skip: 0, take: 50 };
    const balanceQuery = { storeId: STORE_ID, from: new Date(Date.now() - 24 * 60 * 60 * 1000), to: new Date(Date.now() + 60 * 60 * 1000), branchId: null, registerId: null, cashierUserId: null };

    expect((await listCashShiftsData(query)).rows).toEqual([]);
    expect(await getBalanceShiftDifferencesData(balanceQuery)).toEqual([]);

    await closeOffline('cashierB', conflictShiftId, register.id, new Date(), 100);
    await closeOnlineBySupervisor(normalShiftId, register.id, 0);

    const history = await listCashShiftsData(query);
    expect(history.total).toBe(2);
    const byId = new Map(history.rows.map((row) => [row.id, row]));
    expect(byId.get(conflictShiftId)?.isConflict).toBe(true);
    expect(byId.get(normalShiftId)?.isConflict).toBeFalsy();
    const differences = await getBalanceShiftDifferencesData(balanceQuery);
    expect(differences.map((row) => row.shiftId).sort()).toEqual([conflictShiftId, normalShiftId].sort());
  });
});

describe('corregir conteo y anular movimiento en un CONFLICT', () => {
  it('corregir conteo: rechazado sin cerrar (SHIFT_NOT_CLOSED); cerrado, se guarda la corrección y la caja no cambia', async () => {
    await resetShifts();
    const { register, conflictShiftId } = await conflictScenario();

    const whileOpen = await rejectionOf(
      correctCashShiftCountService({ shiftId: conflictShiftId, storeId: STORE_ID, correctedCountedCash: 100, reason: 'x' }, actor('supervisor')),
    );
    expect(whileOpen).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_CLOSED);

    await closeOffline('cashierB', conflictShiftId, register.id, new Date(), 400);
    const result = await correctCashShiftCountService(
      { shiftId: conflictShiftId, storeId: STORE_ID, correctedCountedCash: 450, reason: 'recontado' },
      actor('supervisor'),
    );

    expect(result).toMatchObject({ shiftId: conflictShiftId, previousCountedCash: 400, correctedCountedCash: 450 });
    expect(await prisma.cashShiftCountCorrection.count({ where: { shiftId: conflictShiftId } })).toBe(1);
    expect(Number((await registerOf(register.id)).lastClosedCash)).toBe(0);
  });

  it('anular: sin cerrar, el cajero lo anula sin ajuste; cerrado, el cajero no puede y el supervisor lo anula con ajuste', async () => {
    await resetShifts();
    const { register, conflictShiftId } = await conflictScenario();
    await movementOffline('cashierB', conflictShiftId, new Date(Date.now() - 2000), 100);
    await movementOffline('cashierB', conflictShiftId, new Date(Date.now() - 1000), 200);
    const [first, second] = await prisma.cashMovement.findMany({ where: { shiftId: conflictShiftId }, orderBy: { createdAt: 'asc' } });

    await voidCashMovementService({ movementId: first.id, storeId: STORE_ID, shiftId: conflictShiftId, reason: 'mal cargado' }, actor('cashierB'));
    expect((await prisma.cashMovement.findUniqueOrThrow({ where: { id: first.id } })).voidedAt).not.toBeNull();
    expect(await prisma.cashShiftAdjustment.count({ where: { shiftId: conflictShiftId } })).toBe(0);

    await closeOffline('cashierB', conflictShiftId, register.id);
    const byCashier = await rejectionOf(
      voidCashMovementService({ movementId: second.id, storeId: STORE_ID, shiftId: conflictShiftId, reason: 'x' }, actor('cashierB')),
    );
    expect(byCashier).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);

    await voidCashMovementService({ movementId: second.id, storeId: STORE_ID, shiftId: conflictShiftId, reason: 'duplicado' }, actor('supervisor'));
    const adjustments = await prisma.cashShiftAdjustment.findMany({ where: { shiftId: conflictShiftId } });
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0].kind).toBe('MOVEMENT_VOIDED');
    // Voiding an expense gives the cash back to the expected
    expect(Number(adjustments[0].amount)).toBe(200);
  });
});

describe('isOwnCashShiftClosedByReferenceData (getMyCashShiftAction con localClientReferenceId)', () => {
  it('propio cerrado: true; propio abierto, de otra persona, de otra tienda o desconocido: false', async () => {
    await resetShifts();
    const registerOne = await createRegister();
    const registerTwo = await createRegister();
    const ownReference = crypto.randomUUID();
    const own = await openOffline('cashierA', registerOne.id, ownReference);

    expect(await isOwnCashShiftClosedByReferenceData(STORE_ID, userIds.cashierA, ownReference)).toBe(false);

    await closeOffline('cashierA', own.shiftId!, registerOne.id);
    expect(await isOwnCashShiftClosedByReferenceData(STORE_ID, userIds.cashierA, ownReference)).toBe(true);
    // Someone else asking about the same reference
    expect(await isOwnCashShiftClosedByReferenceData(STORE_ID, userIds.cashierB, ownReference)).toBe(false);
    // The same reference at another store
    expect(await isOwnCashShiftClosedByReferenceData(otherStoreId, userIds.cashierA, ownReference)).toBe(false);
    // A reference the server does not know yet (its opening has not arrived)
    expect(await isOwnCashShiftClosedByReferenceData(STORE_ID, userIds.cashierA, crypto.randomUUID())).toBe(false);

    // A closed shift of B with a reference: A never learns about it
    const otherReference = crypto.randomUUID();
    const ofB = await openOffline('cashierB', registerTwo.id, otherReference);
    await closeOffline('cashierB', ofB.shiftId!, registerTwo.id);
    expect(await isOwnCashShiftClosedByReferenceData(STORE_ID, userIds.cashierA, otherReference)).toBe(false);
    expect(await isOwnCashShiftClosedByReferenceData(STORE_ID, userIds.cashierB, otherReference)).toBe(true);
  });
});
