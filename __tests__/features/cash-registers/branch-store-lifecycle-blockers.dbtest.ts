/**
 * Sucursales y tienda: archivar, cerrar y cierre automático — DB tests (spec §4.0, §4.12, S7, Q3, T16;
 * tasks.md etapa 14b)
 *
 * - Archivar sucursal (y transferir la principal y archivar): rechaza con turno abierto, con efectivo
 *   en una caja y con pagos a proveedor pendientes (cada uno con su mensaje, que dice cómo resolverlo),
 *   sin tocar nada; sin bloqueos archiva la sucursal y todas sus cajas (las de otra sucursal quedan).
 * - Archivar y abrir un turno a la vez: nunca queda un turno abierto en una sucursal archivada.
 * - Cerrar tienda: rechaza con turno abierto; sin turnos cierra y devuelve el efectivo que queda en las
 *   cajas y los pagos pendientes (no bloquean).
 * - Cierre automático (cron de tiendas abandonadas): cierra los turnos sin conteo (AUTO_STORE_CLOSED) y
 *   la tienda, y anota efectivo y pendientes en la metadata del STORE_DELETED.
 * - Una tienda SIN la bandera de cajas: el resultado es el de antes (sin lecturas de caja, sin campos
 *   de caja en el resultado, sin cerrar turnos) y las cajas de la sucursal se archivan igual.
 *
 * La bandera es CASH_REGISTERS_PREVIEW_STORE_IDS (hay un solo id): la tienda con bandera usa ese id y se
 * rehace antes de cada caso; la tienda sin bandera tiene un id propio.
 *
 * Crea y borra filas reales: corre solo con `bun run test:db` (agent-os/test-database.md). Mismo patrón
 * que `employee-lifecycle-blockers.dbtest.ts`. El cron cierra las tiendas de TODOS los dueños anonimizados
 * de la base: en la base de pruebas no debería haber otros.
 */

import { AccountType, CashShiftCloseKind, CashShiftStatus, SupplierPaymentStatus } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test';

import { expectRejection } from '@/__tests__/helpers/expect-rejection';
import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { prisma } from '@/lib/prisma';

// Nothing in these paths may send a real mail.
mock.module('@/features/global/services/email.service', () => ({ sendEmail: async () => ({}) }));

const { openCashShiftService } = await import('@/features/cash-registers/services/open-cash-shift.service');
const { deleteBranchService } = await import('@/features/stores/services/delete-branch.service');
const { transferMainAndDeleteBranchService } = await import('@/features/stores/services/transfer-main-and-delete-branch.service');
const { deleteStoreService } = await import('@/features/stores/services/delete-store.service');
const { forceCloseAbandonedStoresService } = await import('@/features/stores/services/force-close-abandoned-stores.service');

setDefaultTimeout(120000);

const OWNER_EMAIL = 'branch-store-lifecycle-blockers-owner@test.com';
const EMAIL_PREFIX = 'branch-store-lifecycle-blockers-';
const FLAG_STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const FLAG_SUBDOMAIN = 'branch-store-lifecycle-blockers-flag';
const PLAIN_SUBDOMAIN = 'branch-store-lifecycle-blockers-plain';

const ERR = {
  branchOpenShifts: 'errors.branch.hasOpenCashShifts',
  branchCash: 'errors.branch.hasCashInRegisters',
  branchSupplierPayments: 'errors.branch.hasSupplierPayments',
  storeOpenShifts: 'errors.store.hasOpenCashShifts',
};

let ownerId: string;
let mainBranchId: string;
let northBranchId: string;
let personCounter = 0;

async function cleanup() {
  const storeWhere = { store: { owner: { email: OWNER_EMAIL } } };
  await prisma.cashSupplierPayment.deleteMany({ where: storeWhere });
  await prisma.cashMovement.deleteMany({ where: storeWhere });
  await prisma.cashShift.deleteMany({ where: storeWhere });
  await prisma.cashRegister.deleteMany({ where: storeWhere });
  await prisma.storeCashSettings.deleteMany({ where: storeWhere });
  await prisma.storeInvitation.deleteMany({ where: storeWhere });
  await prisma.storeEmployee.deleteMany({ where: storeWhere });
  await prisma.activityLog.deleteMany({ where: storeWhere });
  await prisma.branch.updateMany({ where: storeWhere, data: { stockMovedToBranchId: null } });
  await prisma.branch.deleteMany({ where: storeWhere });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { OR: [{ email: OWNER_EMAIL }, { email: { startsWith: EMAIL_PREFIX } }] } });
}

/** Removes the stores of the owner and rebuilds the one inside the flag: a main branch ("Principal") and a second ("Norte"). */
async function resetStores() {
  const storeWhere = { store: { owner: { email: OWNER_EMAIL } } };
  await prisma.cashSupplierPayment.deleteMany({ where: storeWhere });
  await prisma.cashMovement.deleteMany({ where: storeWhere });
  await prisma.cashShift.deleteMany({ where: storeWhere });
  await prisma.cashRegister.deleteMany({ where: storeWhere });
  await prisma.storeCashSettings.deleteMany({ where: storeWhere });
  await prisma.storeInvitation.deleteMany({ where: storeWhere });
  await prisma.storeEmployee.deleteMany({ where: storeWhere });
  await prisma.activityLog.deleteMany({ where: storeWhere });
  await prisma.branch.updateMany({ where: storeWhere, data: { stockMovedToBranchId: null } });
  await prisma.branch.deleteMany({ where: storeWhere });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.user.update({ where: { id: ownerId }, data: { isAnonymized: false } });

  const store = await prisma.store.create({
    data: { id: FLAG_STORE_ID, name: 'Lifecycle Blockers Flag Store', subdomain: FLAG_SUBDOMAIN, ownerId },
  });
  const main = await prisma.branch.create({ data: { name: 'Principal', storeId: store.id, isMain: true } });
  const north = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id, isMain: false } });
  mainBranchId = main.id;
  northBranchId = north.id;
  await prisma.storeCashSettings.create({ data: { storeId: store.id, mode: 'OPTIONAL', closeTolerance: 0, blindClose: false } });
}

/** A store OUTSIDE the release flag, with the same two branches. Returns the store id and its branches. */
async function createPlainStore() {
  const store = await prisma.store.create({ data: { name: 'Lifecycle Blockers Plain Store', subdomain: PLAIN_SUBDOMAIN, ownerId } });
  const main = await prisma.branch.create({ data: { name: 'Principal', storeId: store.id, isMain: true } });
  const north = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id, isMain: false } });
  return { storeId: store.id, mainBranchId: main.id, northBranchId: north.id };
}

async function createRegister(storeId: string, branchId: string, name: string, lastClosedCash = 0) {
  return prisma.cashRegister.create({ data: { storeId, branchId, name, lastClosedCash } });
}

/** Opens a shift on a new register of the flag store, through the real service (the register holds 1000). */
async function openShift(branchId: string, name: string, userId = ownerId, isOwner = true) {
  const register = await createRegister(FLAG_STORE_ID, branchId, name, 1000);
  const shift = await openCashShiftService(
    { storeId: FLAG_STORE_ID, branchId, registerId: register.id, countedCash: 1000 },
    { userId, isOwner },
  );
  return { register, shiftId: shift.shiftId };
}

/** An open shift written directly — for the store outside the flag, where the service would refuse. */
async function openShiftDirectly(storeId: string, branchId: string, registerId: string) {
  return prisma.cashShift.create({
    data: { storeId, branchId, registerId, openedByUserId: ownerId, openingExpectedCash: 0, openingCountedCash: 0 },
  });
}

async function createPendingPayment(storeId: string, registerId: string) {
  return prisma.cashSupplierPayment.create({
    data: { storeId, registerId, supplierName: 'Proveedor', assignedAmount: 300, createdByUserId: ownerId },
  });
}

async function createEmployee(label: string) {
  personCounter++;
  const user = await prisma.user.create({
    data: {
      email: `${EMAIL_PREFIX}${label}-${personCounter}@test.com`,
      username: `lifecycleblockers${label.replace(/\W/g, '')}${personCounter}`,
      supabaseId: `branch-store-lifecycle-blockers-${label}-${personCounter}`,
    },
  });
  await prisma.storeEmployee.create({
    data: {
      storeId: FLAG_STORE_ID,
      userId: user.id,
      role: 'EMPLOYEE',
      can_operate_cash_register: true,
      can_record_cash_movements: true,
    },
  });
  return user.id;
}

const branchOf = (id: string) => prisma.branch.findUniqueOrThrow({ where: { id } });
const registersOf = (branchId: string) => prisma.cashRegister.findMany({ where: { branchId }, orderBy: { createdAt: 'asc' } });
const shiftOf = (id: string) => prisma.cashShift.findUniqueOrThrow({ where: { id } });
const storeOf = (id: string) => prisma.store.findUniqueOrThrow({ where: { id } });

/** The STORE_DELETED log of the cron is written fire-and-forget: wait for it. */
async function storeDeletedLog(storeId: string) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const log = await prisma.activityLog.findFirst({ where: { storeId, action: 'STORE_DELETED' } });
    if (log) return log;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return null;
}

beforeAll(async () => {
  await cleanup();
  const owner = await prisma.user.create({
    data: { email: OWNER_EMAIL, username: 'branchstorelifecycleblockersowner', supabaseId: 'branch-store-lifecycle-blockers-owner' },
  });
  ownerId = owner.id;
  await prisma.subscription.create({ data: { userId: owner.id, accountType: AccountType.ENTERPRISE } });
});

beforeEach(async () => {
  await resetStores();
});

afterAll(async () => {
  await cleanup();
});

describe('archivar sucursal', () => {
  it('con un turno abierto: rechaza con el mensaje de cerrar el turno y no archiva nada', async () => {
    const { register, shiftId } = await openShift(northBranchId, 'Caja Norte');

    await expectRejection(() => deleteBranchService(northBranchId, FLAG_STORE_ID, ownerId), ERR.branchOpenShifts);

    expect((await branchOf(northBranchId)).deletedAt).toBeNull();
    expect((await registersOf(northBranchId))[0].deletedAt).toBeNull();
    expect((await shiftOf(shiftId)).status).toBe(CashShiftStatus.OPEN);
    expect(register.id).toBe((await registersOf(northBranchId))[0].id);
  });

  it('con efectivo en una caja (sin turno): rechaza con el mensaje de retirarlo; al dejarla en cero se archiva', async () => {
    const register = await createRegister(FLAG_STORE_ID, northBranchId, 'Caja Norte', 500);

    await expectRejection(() => deleteBranchService(northBranchId, FLAG_STORE_ID, ownerId), ERR.branchCash);
    expect((await branchOf(northBranchId)).deletedAt).toBeNull();

    await prisma.cashRegister.update({ where: { id: register.id }, data: { lastClosedCash: 0 } });
    await deleteBranchService(northBranchId, FLAG_STORE_ID, ownerId);

    expect((await branchOf(northBranchId)).deletedAt).not.toBeNull();
  });

  it('con un pago a proveedor pendiente: rechaza con el mensaje de resolverlo; cancelado, se archiva', async () => {
    const register = await createRegister(FLAG_STORE_ID, northBranchId, 'Caja Norte', 0);
    const payment = await createPendingPayment(FLAG_STORE_ID, register.id);

    await expectRejection(() => deleteBranchService(northBranchId, FLAG_STORE_ID, ownerId), ERR.branchSupplierPayments);
    expect((await branchOf(northBranchId)).deletedAt).toBeNull();

    await prisma.cashSupplierPayment.update({ where: { id: payment.id }, data: { status: SupplierPaymentStatus.CANCELLED } });
    await deleteBranchService(northBranchId, FLAG_STORE_ID, ownerId);

    expect((await branchOf(northBranchId)).deletedAt).not.toBeNull();
  });

  it('un pago pendiente en una caja de OTRA sucursal no bloquea esta', async () => {
    const mainRegister = await createRegister(FLAG_STORE_ID, mainBranchId, 'Caja Principal', 0);
    await createPendingPayment(FLAG_STORE_ID, mainRegister.id); // pending, but on ANOTHER branch
    await createRegister(FLAG_STORE_ID, northBranchId, 'Caja Norte', 0);

    await deleteBranchService(northBranchId, FLAG_STORE_ID, ownerId);

    expect((await branchOf(northBranchId)).deletedAt).not.toBeNull();
  });

  it('con turno Y efectivo Y pagos: el mensaje es el del turno (el primero)', async () => {
    const { register } = await openShift(northBranchId, 'Caja Norte');
    await createPendingPayment(FLAG_STORE_ID, register.id);

    await expectRejection(() => deleteBranchService(northBranchId, FLAG_STORE_ID, ownerId), ERR.branchOpenShifts);
  });

  it('sin bloqueos: archiva la sucursal y todas sus cajas; las cajas de otra sucursal quedan', async () => {
    await createRegister(FLAG_STORE_ID, northBranchId, 'Caja 1');
    await createRegister(FLAG_STORE_ID, northBranchId, 'Caja 2');
    await createRegister(FLAG_STORE_ID, mainBranchId, 'Caja Principal');

    await deleteBranchService(northBranchId, FLAG_STORE_ID, ownerId);

    expect((await branchOf(northBranchId)).deletedAt).not.toBeNull();
    const archived = await registersOf(northBranchId);
    expect(archived).toHaveLength(2);
    for (const register of archived) expect(register.deletedAt).not.toBeNull();
    for (const register of await registersOf(mainBranchId)) expect(register.deletedAt).toBeNull();
  });

  it('el turno ya cerrado y la caja en cero no bloquean (se archiva con su historial)', async () => {
    const { register, shiftId } = await openShift(northBranchId, 'Caja Norte');
    await prisma.cashShift.update({ where: { id: shiftId }, data: { status: CashShiftStatus.CLOSED, closedAt: new Date() } });
    await prisma.cashRegister.update({ where: { id: register.id }, data: { lastClosedCash: 0 } });

    await deleteBranchService(northBranchId, FLAG_STORE_ID, ownerId);

    expect((await branchOf(northBranchId)).deletedAt).not.toBeNull();
    expect((await shiftOf(shiftId)).status).toBe(CashShiftStatus.CLOSED); // the history stays
  });

  it('la sucursal principal no se archiva directo (regla de antes), con caja o sin ella', async () => {
    await createRegister(FLAG_STORE_ID, mainBranchId, 'Caja Principal');

    await expectRejection(() => deleteBranchService(mainBranchId, FLAG_STORE_ID, ownerId), 'errors.branch.cannotDeleteMain');
    expect((await branchOf(mainBranchId)).deletedAt).toBeNull();
  });
});

describe('transferir la principal y archivar', () => {
  it('con un turno abierto en la principal: rechaza y la otra NO pasa a ser la principal', async () => {
    await openShift(mainBranchId, 'Caja Principal');

    await expectRejection(() => transferMainAndDeleteBranchService(mainBranchId, northBranchId, FLAG_STORE_ID, ownerId), ERR.branchOpenShifts);

    expect((await branchOf(mainBranchId)).isMain).toBe(true);
    expect((await branchOf(mainBranchId)).deletedAt).toBeNull();
    expect((await branchOf(northBranchId)).isMain).toBe(false);
  });

  it('con efectivo o con pagos pendientes: los mismos mensajes, sin cambios', async () => {
    const register = await createRegister(FLAG_STORE_ID, mainBranchId, 'Caja Principal', 800);
    await expectRejection(() => transferMainAndDeleteBranchService(mainBranchId, northBranchId, FLAG_STORE_ID, ownerId), ERR.branchCash);

    await prisma.cashRegister.update({ where: { id: register.id }, data: { lastClosedCash: 0 } });
    await createPendingPayment(FLAG_STORE_ID, register.id);
    await expectRejection(
      () => transferMainAndDeleteBranchService(mainBranchId, northBranchId, FLAG_STORE_ID, ownerId),
      ERR.branchSupplierPayments,
    );

    expect((await branchOf(mainBranchId)).isMain).toBe(true);
    expect((await branchOf(northBranchId)).isMain).toBe(false);
  });

  it('sin bloqueos: la otra pasa a ser la principal, se archiva la anterior y sus cajas', async () => {
    await createRegister(FLAG_STORE_ID, mainBranchId, 'Caja Principal');
    await createRegister(FLAG_STORE_ID, northBranchId, 'Caja Norte');

    await transferMainAndDeleteBranchService(mainBranchId, northBranchId, FLAG_STORE_ID, ownerId);

    const oldMain = await branchOf(mainBranchId);
    expect(oldMain.deletedAt).not.toBeNull();
    expect(oldMain.isMain).toBe(false);
    expect((await branchOf(northBranchId)).isMain).toBe(true);
    for (const register of await registersOf(mainBranchId)) expect(register.deletedAt).not.toBeNull();
    for (const register of await registersOf(northBranchId)) expect(register.deletedAt).toBeNull();
  });
});

describe('archivar y abrir un turno a la vez', () => {
  it('cuatro rondas: nunca queda un turno abierto en una sucursal archivada, y sus cajas quedan archivadas', async () => {
    for (let round = 0; round < 4; round++) {
      await prisma.cashShift.updateMany({
        where: { storeId: FLAG_STORE_ID, status: CashShiftStatus.OPEN },
        data: { status: CashShiftStatus.CLOSED, closedAt: new Date() },
      });
      const branch = await prisma.branch.create({ data: { name: `Carrera ${round}`, storeId: FLAG_STORE_ID, isMain: false } });
      const register = await createRegister(FLAG_STORE_ID, branch.id, `Caja carrera ${round}`, 0);

      const [archiveResult, openResult] = await Promise.allSettled([
        deleteBranchService(branch.id, FLAG_STORE_ID, ownerId),
        openCashShiftService(
          { storeId: FLAG_STORE_ID, branchId: branch.id, registerId: register.id, countedCash: 0 },
          { userId: ownerId, isOwner: true },
        ),
      ]);

      const archivedBranch = await branchOf(branch.id);
      const openShifts = await prisma.cashShift.count({ where: { branchId: branch.id, status: CashShiftStatus.OPEN } });
      const archiveOutcome = archiveResult.status === 'fulfilled' ? 'ok' : (archiveResult.reason as Error).message;

      // Either the archive won (and the opening failed), or the opening won (and the archive was rejected for its open shift).
      expect({ round, archiveAllowed: archiveOutcome === 'ok' || archiveOutcome === ERR.branchOpenShifts, archiveOutcome }).toEqual({
        round,
        archiveAllowed: true,
        archiveOutcome,
      });
      // The invariant: an archived branch has no open shift, and its registers are archived with it.
      if (archivedBranch.deletedAt) {
        expect({ round, openShifts }).toEqual({ round, openShifts: 0 });
        for (const row of await registersOf(branch.id)) expect(row.deletedAt).not.toBeNull();
      } else {
        expect(openResult.status).toBe('fulfilled');
      }
    }
  });
});

describe('cerrar tienda', () => {
  it('con un turno abierto: rechaza con el mensaje de cerrar los turnos, y la tienda sigue abierta con todo igual', async () => {
    const { shiftId } = await openShift(northBranchId, 'Caja Norte');

    await expectRejection(() => deleteStoreService(FLAG_STORE_ID, ownerId), ERR.storeOpenShifts);

    const store = await storeOf(FLAG_STORE_ID);
    expect(store.deletedAt).toBeNull();
    expect(store.subdomain).toBe(FLAG_SUBDOMAIN);
    expect((await shiftOf(shiftId)).status).toBe(CashShiftStatus.OPEN);
    expect((await branchOf(northBranchId)).deletedAt).toBeNull();
  });

  it('sin turnos, con efectivo en las cajas y pagos pendientes: cierra y los devuelve (no bloquean)', async () => {
    const register = await createRegister(FLAG_STORE_ID, northBranchId, 'Caja Norte', 750);
    const payment = await createPendingPayment(FLAG_STORE_ID, register.id);

    const result = await deleteStoreService(FLAG_STORE_ID, ownerId);

    expect(result.cashLeftInRegisters).toEqual([
      { registerId: register.id, registerName: 'Caja Norte', branchId: northBranchId, branchName: 'Norte', amount: 750 },
    ]);
    expect(result.pendingSupplierPaymentIds).toEqual([payment.id]);
    const store = await storeOf(FLAG_STORE_ID);
    expect(store.deletedAt).not.toBeNull();
    expect((await branchOf(northBranchId)).deletedAt).not.toBeNull();
  });

  it('sin turnos, sin efectivo y sin pendientes: cierra y devuelve las listas vacías', async () => {
    await createRegister(FLAG_STORE_ID, northBranchId, 'Caja Norte', 0);

    const result = await deleteStoreService(FLAG_STORE_ID, ownerId);

    expect(result.cashLeftInRegisters).toEqual([]);
    expect(result.pendingSupplierPaymentIds).toEqual([]);
    expect((await storeOf(FLAG_STORE_ID)).deletedAt).not.toBeNull();
  });

  it('un turno CERRADO no bloquea el cierre', async () => {
    const { shiftId } = await openShift(northBranchId, 'Caja Norte');
    await prisma.cashShift.update({ where: { id: shiftId }, data: { status: CashShiftStatus.CLOSED, closedAt: new Date() } });

    await deleteStoreService(FLAG_STORE_ID, ownerId);

    expect((await storeOf(FLAG_STORE_ID)).deletedAt).not.toBeNull();
  });
});

describe('cierre automático de tiendas abandonadas', () => {
  /** The cron closes the stores of anonymized owners. Always restores the owner. */
  async function runCron() {
    await prisma.user.update({ where: { id: ownerId }, data: { isAnonymized: true } });
    try {
      return await forceCloseAbandonedStoresService();
    } finally {
      await prisma.user.update({ where: { id: ownerId }, data: { isAnonymized: false } });
    }
  }

  it('cierra el turno abierto sin conteo (AUTO_STORE_CLOSED), deja la caja con el esperado y cierra la tienda', async () => {
    const { register, shiftId } = await openShift(northBranchId, 'Caja Norte');

    const result = await runCron();

    expect(result.closedSubdomains).toContain(FLAG_SUBDOMAIN);
    const shift = await shiftOf(shiftId);
    expect(shift.status).toBe(CashShiftStatus.CLOSED);
    expect(shift.closeKind).toBe(CashShiftCloseKind.AUTO_STORE_CLOSED);
    expect(shift.closingCountedCash).toBeNull();
    expect(Number(shift.closingExpectedCash)).toBe(1000);
    expect(Number((await prisma.cashRegister.findUniqueOrThrow({ where: { id: register.id } })).lastClosedCash)).toBe(1000);
    expect((await storeOf(FLAG_STORE_ID)).deletedAt).not.toBeNull();
    expect((await branchOf(northBranchId)).deletedAt).not.toBeNull();
  });

  it('con dos turnos abiertos (dos personas): cierra los dos', async () => {
    const employeeId = await createEmployee('cron-cashier');
    const first = await openShift(northBranchId, 'Caja Norte');
    const second = await openShift(mainBranchId, 'Caja Principal', employeeId, false);

    await runCron();

    for (const shiftId of [first.shiftId, second.shiftId]) {
      const shift = await shiftOf(shiftId);
      expect(shift.status).toBe(CashShiftStatus.CLOSED);
      expect(shift.closeKind).toBe(CashShiftCloseKind.AUTO_STORE_CLOSED);
    }
    expect((await storeOf(FLAG_STORE_ID)).deletedAt).not.toBeNull();
  });

  it('anota el efectivo que queda y los pagos pendientes en la metadata del STORE_DELETED', async () => {
    const { register } = await openShift(northBranchId, 'Caja Norte');
    const payment = await createPendingPayment(FLAG_STORE_ID, register.id);

    await runCron();

    const log = await storeDeletedLog(FLAG_STORE_ID);
    expect(log).not.toBeNull();
    const metadata = log?.metadata as { cashLeftInRegisters?: Array<Record<string, unknown>>; pendingSupplierPaymentIds?: string[] };
    expect(metadata.cashLeftInRegisters).toEqual([
      { registerId: register.id, registerName: 'Caja Norte', branchId: northBranchId, branchName: 'Norte', amount: 1000 },
    ]);
    expect(metadata.pendingSupplierPaymentIds).toEqual([payment.id]);
  });

  it('sin turnos ni efectivo: cierra la tienda y el log no lleva datos de caja', async () => {
    await runCron();

    expect((await storeOf(FLAG_STORE_ID)).deletedAt).not.toBeNull();
    const log = await storeDeletedLog(FLAG_STORE_ID);
    expect(log).not.toBeNull();
    const metadata = (log?.metadata ?? {}) as Record<string, unknown>;
    expect('cashLeftInRegisters' in metadata).toBe(false);
    expect('pendingSupplierPaymentIds' in metadata).toBe(false);
  });
});

describe('una tienda SIN la bandera de cajas: el resultado es el de antes', () => {
  it('archivar sucursal con turno abierto, efectivo y pagos pendientes: archiva igual, y archiva las cajas de la sucursal', async () => {
    const plain = await createPlainStore();
    const register = await createRegister(plain.storeId, plain.northBranchId, 'Caja Norte', 900);
    await openShiftDirectly(plain.storeId, plain.northBranchId, register.id);
    await createPendingPayment(plain.storeId, register.id);

    await deleteBranchService(plain.northBranchId, plain.storeId, ownerId);

    expect((await branchOf(plain.northBranchId)).deletedAt).not.toBeNull();
    expect((await registersOf(plain.northBranchId))[0].deletedAt).not.toBeNull();
  });

  it('transferir la principal y archivar con turno abierto: archiva igual', async () => {
    const plain = await createPlainStore();
    const register = await createRegister(plain.storeId, plain.mainBranchId, 'Caja Principal', 100);
    await openShiftDirectly(plain.storeId, plain.mainBranchId, register.id);

    await transferMainAndDeleteBranchService(plain.mainBranchId, plain.northBranchId, plain.storeId, ownerId);

    expect((await branchOf(plain.mainBranchId)).deletedAt).not.toBeNull();
    expect((await branchOf(plain.northBranchId)).isMain).toBe(true);
    expect((await registersOf(plain.mainBranchId))[0].deletedAt).not.toBeNull();
  });

  it('cerrar la tienda con un turno abierto: cierra, y el resultado no trae campos de caja', async () => {
    const plain = await createPlainStore();
    const register = await createRegister(plain.storeId, plain.northBranchId, 'Caja Norte', 500);
    await openShiftDirectly(plain.storeId, plain.northBranchId, register.id);
    await createPendingPayment(plain.storeId, register.id);

    const result = await deleteStoreService(plain.storeId, ownerId);

    expect((await storeOf(plain.storeId)).deletedAt).not.toBeNull();
    expect('cashLeftInRegisters' in result).toBe(false);
    expect('pendingSupplierPaymentIds' in result).toBe(false);
    expect(Object.keys(result).sort()).toEqual(['name', 'subdomain', 'unresolvedBatchItems']);
  });

  it('cierre automático: no cierra ningún turno (queda como estaba) y cierra la tienda como antes', async () => {
    const plain = await createPlainStore();
    const register = await createRegister(plain.storeId, plain.northBranchId, 'Caja Norte', 500);
    const shift = await openShiftDirectly(plain.storeId, plain.northBranchId, register.id);
    await prisma.user.update({ where: { id: ownerId }, data: { isAnonymized: true } });

    let result;
    try {
      result = await forceCloseAbandonedStoresService();
    } finally {
      await prisma.user.update({ where: { id: ownerId }, data: { isAnonymized: false } });
    }

    expect(result.closedSubdomains).toContain(PLAIN_SUBDOMAIN);
    expect((await storeOf(plain.storeId)).deletedAt).not.toBeNull();
    expect((await shiftOf(shift.id)).status).toBe(CashShiftStatus.OPEN);
  });
});
