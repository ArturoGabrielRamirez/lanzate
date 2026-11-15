/**
 * Shift history, count corrections and who reads a shift's detail — against
 * the test database (spec §4.6, §6.3, §7; tasks.md stage 13)
 *
 * - History (`listCashShiftsService` → `listCashShiftsData`, with the input
 *   `listCashShiftsSchema` gives the action): only CLOSED shifts of the store,
 *   newest close first; filters by branch, register, cashier and closing
 *   days (Argentine days: a shift closed at 23:30 ART belongs to that day,
 *   not to the next UTC day); paging; each row's three numbers count only
 *   the CASH adjustments and the latest correction.
 * - Correction (`correctCashShiftCountService`, the real one): stores the
 *   count in force as "previous" and the new one, the reason trimmed and who
 *   corrected; never touches the shift (its original count stays) nor the
 *   register's `lastClosedCash`; a second correction chains on the first; a
 *   shift closed without a count stores `previous = null`; an open shift,
 *   another store's shift or a non-supervisor are rejected without writing;
 *   two corrections at once both land, chained (they wait on the shift's
 *   NO KEY UPDATE); the activity log gets CASH_SHIFT_COUNT_CORRECTED.
 * - Detail (`getStoreAccessContextData` → `getCashActorContext` →
 *   `getCashShiftDetailService`, the page's own chain): only the owner and
 *   `can_supervise_cash_registers` read it, open or closed; a cashier gets
 *   null for someone else's shift AND for their own open shift (Horacio,
 *   2026-11-14, option (c)) and their own closed one; another store's shift
 *   is null for a supervisor too. The detail brings the original count, the
 *   corrections, the first count and the between-shifts movements.
 *
 * Creates and deletes real rows: runs only with `bun run test:db`
 * (agent-os/test-database.md). Own owner (`cash-shift-history-owner@test.com`)
 * and its stores: the flag's preview store id and a second store outside it.
 * Everything is cleaned filtering by that owner's stores, never by a value
 * that could be undefined. Shifts are inserted straight with `prisma` (as in
 * `drawer-scope.dbtest.ts`): what is tested is the reading and the correction.
 */

import { AccountType, type Prisma } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getCashShiftDetailData } from '@/features/cash-registers/data/get-cash-shift-detail.data';
import { listCashShiftsSchema } from '@/features/cash-registers/schemas/list-cash-shifts.schema';
import { correctCashShiftCountService } from '@/features/cash-registers/services/correct-cash-shift-count.service';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import { getCashShiftDetailService } from '@/features/cash-registers/services/get-cash-shift-detail.service';
import { listCashShiftsService } from '@/features/cash-registers/services/list-cash-shifts.service';
import type { CashShiftActor } from '@/features/cash-registers/types/cash-registers.types';
import { ACTIVITY_ACTIONS } from '@/features/global/constants/activity-log.constants';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import { prisma } from '@/lib/prisma';

setDefaultTimeout(60000);

const OWNER_EMAIL = 'cash-shift-history-owner@test.com';
const EMPLOYEE_EMAILS = {
  cashier: 'cash-shift-history-cashier@test.com',
  other: 'cash-shift-history-other@test.com',
  supervisor: 'cash-shift-history-supervisor@test.com',
} as const;
type EmployeeKey = keyof typeof EMPLOYEE_EMAILS;

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const SUBDOMAIN = 'cash-shift-history-test-store';
const OUTSIDE_SUBDOMAIN = 'cash-shift-history-outside-test-store';

const HOUR = 3600_000;

let ownerId: string;
const userIds = {} as Record<EmployeeKey, string>;
let centroId: string;
let norteId: string;
let register1Id: string;
let register2Id: string;
let register3Id: string;
let outsideStoreId: string;
let outsideBranchId: string;
let outsideRegisterId: string;

/**
 * Each block seeds its rows from its first test, not from a nested
 * `beforeAll`: with bun 1.2.2 the nested `beforeAll` hooks ran before the
 * tests of the earlier blocks (see drawer-scope.dbtest.ts). Tests run in
 * order, so a lazy seed per block keeps the blocks apart.
 */
function once(run: () => Promise<void>): () => Promise<void> {
  let pending: Promise<void> | null = null;
  return () => (pending ??= run());
}

/** Only this owner's stores: never a filter that could be undefined. */
const ownStores = { store: { owner: { email: OWNER_EMAIL } } } as const;

async function cleanup() {
  await prisma.cashMovement.deleteMany({ where: ownStores });
  // Cascades to method totals, adjustments and count corrections
  await prisma.cashShift.deleteMany({ where: ownStores });
  await prisma.cashRegister.deleteMany({ where: ownStores });
  await prisma.storeCashSettings.deleteMany({ where: ownStores });
  await prisma.storeEmployee.deleteMany({ where: ownStores });
  await prisma.branch.deleteMany({ where: ownStores });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  // Cascades to their activity logs
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, ...Object.values(EMPLOYEE_EMAILS)] } } });
}

/** Between blocks: no shifts or movements left in this owner's stores. */
async function resetShifts() {
  await prisma.cashMovement.deleteMany({ where: ownStores });
  await prisma.cashShift.deleteMany({ where: ownStores });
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

function supervisorActor(userId: string): CashShiftActor {
  return { userId, isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: true };
}
function cashierActor(userId: string): CashShiftActor {
  return { userId, isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: false };
}

interface ClosedFields {
  closedAt: Date;
  expected: number;
  counted: number | null;
  closeKind?: 'COUNTED' | 'AUTO_STORE_CLOSED' | 'AUTO_EMPLOYEE_DEACTIVATED';
  revealedCountedCash?: number | null;
  previousShiftId?: string | null;
}

async function createShift(input: {
  registerId: string;
  branchId: string;
  userId: string;
  openedAt: Date;
  storeId?: string;
  closed?: ClosedFields;
}): Promise<string> {
  const closed = input.closed;
  const data: Prisma.CashShiftUncheckedCreateInput = {
    storeId: input.storeId ?? STORE_ID,
    branchId: input.branchId,
    registerId: input.registerId,
    openedByUserId: input.userId,
    openedAt: input.openedAt,
    openingExpectedCash: 0,
    openingCountedCash: 0,
    status: closed ? 'CLOSED' : 'OPEN',
    previousShiftId: closed?.previousShiftId ?? null,
    ...(closed
      ? {
          closedAt: closed.closedAt,
          closedByUserId: input.userId,
          closeKind: closed.closeKind ?? 'COUNTED',
          closingExpectedCash: closed.expected,
          closingCountedCash: closed.counted,
          closingDifference: closed.counted === null ? null : closed.counted - closed.expected,
          leftInRegister: closed.counted,
          revealedCountedCash: closed.revealedCountedCash ?? null,
        }
      : {}),
  };
  return (await prisma.cashShift.create({ data })).id;
}

async function addAdjustment(shiftId: string, method: 'CASH' | 'MERCADOPAGO' | 'CARD', amount: number) {
  await prisma.cashShiftAdjustment.create({
    data: { shiftId, groupId: `group-${shiftId}-${method}-${amount}`, kind: 'PAYMENT_VOIDED', method, amount, reason: 'test' },
  });
}

async function addCorrection(shiftId: string, previous: number | null, corrected: number, createdAt: Date) {
  await prisma.cashShiftCountCorrection.create({
    data: { shiftId, previousCountedCash: previous, correctedCountedCash: corrected, reason: 'seed', correctedByUserId: ownerId, createdAt },
  });
}

/** What the action hands the service: the schema's output for these filters. */
async function history(filters: Record<string, unknown>) {
  const validated = await listCashShiftsSchema.validate({ storeId: STORE_ID, ...filters }, { abortEarly: false, stripUnknown: true });
  return listCashShiftsService(validated);
}

/** The detail page's own chain: access by subdomain → actor → service. */
async function detailAs(userId: string, shiftId: string, subdomain = SUBDOMAIN) {
  const access = await getStoreAccessContextData(subdomain, userId);
  if (!access) return null;
  const actor = getCashActorContext(access);
  return getCashShiftDetailService({ shiftId, storeId: access.store.id, viewerIsSupervisor: actor.isSupervisor });
}

beforeAll(async () => {
  await cleanup();

  const owner = await prisma.user.create({
    data: { email: OWNER_EMAIL, username: 'cashshifthistoryowner', supabaseId: 'cash-shift-history-owner', displayName: 'Dueña' },
  });
  ownerId = owner.id;
  await prisma.subscription.create({ data: { userId: ownerId, accountType: AccountType.ENTERPRISE } });

  await prisma.store.create({ data: { id: STORE_ID, name: 'Cash Shift History Store', subdomain: SUBDOMAIN, ownerId } });
  centroId = (await prisma.branch.create({ data: { name: 'Centro', storeId: STORE_ID, isMain: true } })).id;
  norteId = (await prisma.branch.create({ data: { name: 'Norte', storeId: STORE_ID } })).id;
  register1Id = (await prisma.cashRegister.create({ data: { storeId: STORE_ID, branchId: centroId, name: 'Caja 1', lastClosedCash: 777 } })).id;
  register2Id = (await prisma.cashRegister.create({ data: { storeId: STORE_ID, branchId: centroId, name: 'Caja 2' } })).id;
  register3Id = (await prisma.cashRegister.create({ data: { storeId: STORE_ID, branchId: norteId, name: 'Caja 3' } })).id;
  await prisma.storeCashSettings.create({ data: { storeId: STORE_ID, mode: 'OPTIONAL', closeTolerance: 0, blindClose: true } });

  for (const key of Object.keys(EMPLOYEE_EMAILS) as EmployeeKey[]) {
    const user = await prisma.user.create({
      data: { email: EMPLOYEE_EMAILS[key], username: `cashshifthistory${key}`, supabaseId: `cash-shift-history-${key}`, displayName: `Persona ${key}` },
    });
    userIds[key] = user.id;
  }
  await prisma.storeEmployee.createMany({
    data: [
      { storeId: STORE_ID, userId: userIds.cashier, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true },
      { storeId: STORE_ID, userId: userIds.other, role: 'EMPLOYEE', can_operate_cash_register: true, can_record_cash_movements: true },
      { storeId: STORE_ID, userId: userIds.supervisor, role: 'EMPLOYEE', can_operate_cash_register: true, can_supervise_cash_registers: true },
    ],
  });

  // A second store of the same owner, outside the release flag; the supervisor works there too
  const outside = await prisma.store.create({ data: { name: 'Cash Shift History Outside', subdomain: OUTSIDE_SUBDOMAIN, ownerId } });
  outsideStoreId = outside.id;
  outsideBranchId = (await prisma.branch.create({ data: { name: 'Única', storeId: outsideStoreId, isMain: true } })).id;
  outsideRegisterId = (await prisma.cashRegister.create({ data: { storeId: outsideStoreId, branchId: outsideBranchId, name: 'Caja afuera' } })).id;
  await prisma.storeEmployee.create({
    data: { storeId: outsideStoreId, userId: userIds.supervisor, role: 'EMPLOYEE', can_operate_cash_register: true, can_supervise_cash_registers: true },
  });
});

afterAll(async () => {
  // The correction's activity log is fire-and-forget: give it a moment before deleting its user
  await new Promise((resolve) => setTimeout(resolve, 300));
  await cleanup();
});

describe('historial: filtros, orden y página', () => {
  const ids = {} as Record<'s1' | 's2' | 's3' | 'open' | 'outside', string>;

  const seed = once(async () => {
    await resetShifts();
    // s1: Caja 1 (Centro), cashier, closed 10/11 15:00 ART; expected 1.000, counted 900;
    //     a −100 cash adjustment, an MP adjustment (does not count) and two corrections (the latest 1.000 is in force)
    ids.s1 = await createShift({
      registerId: register1Id,
      branchId: centroId,
      userId: userIds.cashier,
      openedAt: new Date('2026-11-10T12:00:00Z'),
      closed: { closedAt: new Date('2026-11-10T18:00:00Z'), expected: 1000, counted: 900 },
    });
    await addAdjustment(ids.s1, 'CASH', -100);
    await addAdjustment(ids.s1, 'MERCADOPAGO', -5000);
    await addCorrection(ids.s1, 900, 950, new Date('2026-11-11T10:00:00Z'));
    await addCorrection(ids.s1, 950, 1000, new Date('2026-11-11T11:00:00Z'));
    // s2: Caja 2 (Centro), other, closed 10/11 23:30 ART = 11/11 02:30 UTC: belongs to the 10th
    ids.s2 = await createShift({
      registerId: register2Id,
      branchId: centroId,
      userId: userIds.other,
      openedAt: new Date('2026-11-10T20:00:00Z'),
      closed: { closedAt: new Date('2026-11-11T02:30:00Z'), expected: 500, counted: 500 },
    });
    // s3: Caja 3 (Norte), cashier, closed 12/11 10:00 ART, without a count
    ids.s3 = await createShift({
      registerId: register3Id,
      branchId: norteId,
      userId: userIds.cashier,
      openedAt: new Date('2026-11-12T11:00:00Z'),
      closed: { closedAt: new Date('2026-11-12T13:00:00Z'), expected: 2000, counted: null, closeKind: 'AUTO_EMPLOYEE_DEACTIVATED' },
    });
    // Open shift: never in the history
    ids.open = await createShift({ registerId: register2Id, branchId: centroId, userId: userIds.supervisor, openedAt: new Date('2026-11-12T12:00:00Z') });
    // Closed shift of the other store: never in this store's history
    ids.outside = await createShift({
      storeId: outsideStoreId,
      registerId: outsideRegisterId,
      branchId: outsideBranchId,
      userId: userIds.supervisor,
      openedAt: new Date('2026-11-10T12:00:00Z'),
      closed: { closedAt: new Date('2026-11-10T19:00:00Z'), expected: 100, counted: 100 },
    });
  });

  it('sin filtros: solo los cerrados de la tienda, el cierre más nuevo primero', async () => {
    await seed();
    const page = await history({});
    expect(page.total).toBe(3);
    expect(page.rows.map((row) => row.id)).toEqual([ids.s3, ids.s2, ids.s1]);
  });

  it('por sucursal', async () => {
    await seed();
    expect((await history({ branchId: norteId })).rows.map((row) => row.id)).toEqual([ids.s3]);
    expect((await history({ branchId: centroId })).rows.map((row) => row.id)).toEqual([ids.s2, ids.s1]);
  });

  it('por caja', async () => {
    await seed();
    expect((await history({ registerId: register1Id })).rows.map((row) => row.id)).toEqual([ids.s1]);
    // Caja 2 has a closed and an open shift: only the closed one
    expect((await history({ registerId: register2Id })).rows.map((row) => row.id)).toEqual([ids.s2]);
  });

  it('por cajero (quien abrió)', async () => {
    await seed();
    expect((await history({ cashierUserId: userIds.cashier })).rows.map((row) => row.id)).toEqual([ids.s3, ids.s1]);
    expect((await history({ cashierUserId: userIds.supervisor })).rows).toEqual([]);
  });

  it('por día argentino de cierre: el de las 23:30 ART es del día 10, no del 11', async () => {
    await seed();
    expect((await history({ from: '2026-11-10', to: '2026-11-10' })).rows.map((row) => row.id)).toEqual([ids.s2, ids.s1]);
    expect((await history({ from: '2026-11-11', to: '2026-11-11' })).rows).toEqual([]);
    expect((await history({ from: '2026-11-11' })).rows.map((row) => row.id)).toEqual([ids.s3]);
    expect((await history({ to: '2026-11-11' })).rows.map((row) => row.id)).toEqual([ids.s2, ids.s1]);
  });

  it('filtros combinados y filtros vacíos ("" = todos)', async () => {
    await seed();
    expect((await history({ branchId: centroId, cashierUserId: userIds.cashier })).rows.map((row) => row.id)).toEqual([ids.s1]);
    expect((await history({ branchId: '', registerId: '', cashierUserId: '', from: '', to: '' })).total).toBe(3);
  });

  it('página: tamaño 2, página 2 trae el último y el total sigue siendo 3', async () => {
    await seed();
    const page = await history({ page: 2, pageSize: 2 });
    expect(page.total).toBe(3);
    expect(page.rows.map((row) => row.id)).toEqual([ids.s1]);
  });

  it('los tres números de cada fila: solo ajustes CASH y la última corrección', async () => {
    await seed();
    const rows = (await history({})).rows;
    const s1 = rows.find((row) => row.id === ids.s1);
    // At the close 900 − 1.000 = −100; adjustments −100 (MP ignored); explained 1.000 − (1.000 − 100) = +100
    expect(s1?.difference).toEqual({ closingDifference: -100, adjustmentsTotal: -100, explainedDifference: 100, effectiveCountedCash: 1000 });
    expect(s1?.hasCorrection).toBe(true);
    expect(s1).toMatchObject({ registerName: 'Caja 1', branchName: 'Centro', cashierName: 'Persona cashier', closeKind: 'COUNTED' });

    const s3 = rows.find((row) => row.id === ids.s3);
    expect(s3?.difference.closingDifference).toBeNull();
    expect(s3?.difference.explainedDifference).toBeNull();
    expect(s3?.hasCorrection).toBe(false);
    expect(s3?.closeKind).toBe('AUTO_EMPLOYEE_DEACTIVATED');
  });
});

describe('corregir el conteo: guarda el original y el corregido', () => {
  let closedId: string;
  let uncountedId: string;
  let openId: string;
  let outsideClosedId: string;

  const seed = once(async () => {
    await resetShifts();
    closedId = await createShift({
      registerId: register1Id,
      branchId: centroId,
      userId: userIds.cashier,
      openedAt: new Date(Date.now() - 10 * HOUR),
      closed: { closedAt: new Date(Date.now() - 2 * HOUR), expected: 15000, counted: 14000 },
    });
    uncountedId = await createShift({
      registerId: register3Id,
      branchId: norteId,
      userId: userIds.other,
      openedAt: new Date(Date.now() - 10 * HOUR),
      closed: { closedAt: new Date(Date.now() - 3 * HOUR), expected: 8000, counted: null, closeKind: 'AUTO_STORE_CLOSED' },
    });
    openId = await createShift({ registerId: register2Id, branchId: centroId, userId: userIds.cashier, openedAt: new Date(Date.now() - HOUR) });
    outsideClosedId = await createShift({
      storeId: outsideStoreId,
      registerId: outsideRegisterId,
      branchId: outsideBranchId,
      userId: userIds.supervisor,
      openedAt: new Date(Date.now() - 10 * HOUR),
      closed: { closedAt: new Date(Date.now() - 2 * HOUR), expected: 100, counted: 100 },
    });
  });

  it('la primera corrección guarda el conteo del cierre como anterior, el nuevo, el motivo recortado y quién; el turno y la caja no cambian', async () => {
    await seed();
    const before = await prisma.cashShift.findUniqueOrThrow({ where: { id: closedId } });

    const result = await correctCashShiftCountService(
      { shiftId: closedId, storeId: STORE_ID, correctedCountedCash: 15000, reason: '  apareció un fajo  ' },
      supervisorActor(userIds.supervisor),
    );
    expect(result).toMatchObject({ shiftId: closedId, previousCountedCash: 14000, correctedCountedCash: 15000 });

    const rows = await prisma.cashShiftCountCorrection.findMany({ where: { shiftId: closedId } });
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe(result.correctionId);
    expect(rows[0].previousCountedCash?.toNumber()).toBe(14000);
    expect(rows[0].correctedCountedCash.toNumber()).toBe(15000);
    expect(rows[0].reason).toBe('apareció un fajo');
    expect(rows[0].correctedByUserId).toBe(userIds.supervisor);

    const after = await prisma.cashShift.findUniqueOrThrow({ where: { id: closedId } });
    expect(after.closingCountedCash?.toNumber()).toBe(14000);
    expect(after.closingDifference?.toNumber()).toBe(-1000);
    expect(after.status).toBe('CLOSED');
    expect(after.updatedAt.getTime()).toBe(before.updatedAt.getTime());
    const register = await prisma.cashRegister.findUniqueOrThrow({ where: { id: register1Id } });
    expect(register.lastClosedCash.toNumber()).toBe(777);
  });

  it('la segunda corrección (el dueño) toma como anterior la primera', async () => {
    await seed();
    const result = await correctCashShiftCountService(
      { shiftId: closedId, storeId: STORE_ID, correctedCountedCash: 14800, reason: 'recontado' },
      { userId: ownerId, isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true },
    );
    expect(result.previousCountedCash).toBe(15000);
    expect(await prisma.cashShiftCountCorrection.count({ where: { shiftId: closedId } })).toBe(2);
  });

  it('el detalle muestra el original, las dos correcciones en orden y la diferencia explicada con la última', async () => {
    await seed();
    const detail = await getCashShiftDetailData(closedId, STORE_ID);
    expect(detail?.closingCountedCash).toBe(14000);
    expect(detail?.corrections.map((correction) => [correction.previousCountedCash, correction.correctedCountedCash])).toEqual([
      [14000, 15000],
      [15000, 14800],
    ]);
    expect(detail?.corrections[0].correctedByName).toBe('Persona supervisor');
    expect(detail?.difference).toEqual({ closingDifference: -1000, adjustmentsTotal: 0, explainedDifference: -200, effectiveCountedCash: 14800 });
  });

  it('queda en el historial de actividad (CASH_SHIFT_COUNT_CORRECTED, fire-and-forget)', async () => {
    await seed();
    let logs: Array<{ metadata: Prisma.JsonValue }> = [];
    for (let attempt = 0; attempt < 20 && logs.length < 2; attempt++) {
      logs = await prisma.activityLog.findMany({
        where: { storeId: STORE_ID, entityId: closedId, action: ACTIVITY_ACTIONS.CASH_SHIFT_COUNT_CORRECTED },
        select: { metadata: true },
      });
      if (logs.length < 2) await new Promise((resolve) => setTimeout(resolve, 100));
    }
    expect(logs).toHaveLength(2);
    expect(logs.map((log) => (log.metadata as { correctedCountedCash?: number }).correctedCountedCash).sort()).toEqual([14800, 15000]);
  });

  it('un turno cerrado sin conteo se corrige con anterior null', async () => {
    await seed();
    const result = await correctCashShiftCountService(
      { shiftId: uncountedId, storeId: STORE_ID, correctedCountedCash: 7900, reason: 'contado al otro día' },
      supervisorActor(userIds.supervisor),
    );
    expect(result.previousCountedCash).toBeNull();
    const row = await prisma.cashShiftCountCorrection.findFirstOrThrow({ where: { shiftId: uncountedId } });
    expect(row.previousCountedCash).toBeNull();
    expect(row.correctedCountedCash.toNumber()).toBe(7900);
  });

  it('un turno abierto: SHIFT_NOT_CLOSED y nada escrito', async () => {
    await seed();
    const message = await rejectionOf(
      correctCashShiftCountService({ shiftId: openId, storeId: STORE_ID, correctedCountedCash: 100, reason: 'x' }, supervisorActor(userIds.supervisor)),
    );
    expect(message).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_CLOSED);
    expect(await prisma.cashShiftCountCorrection.count({ where: { shiftId: openId } })).toBe(0);
  });

  it('un turno de otra tienda: SHIFT_NOT_FOUND y nada escrito', async () => {
    await seed();
    const message = await rejectionOf(
      correctCashShiftCountService(
        { shiftId: outsideClosedId, storeId: STORE_ID, correctedCountedCash: 100, reason: 'x' },
        supervisorActor(userIds.supervisor),
      ),
    );
    expect(message).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);
    expect(await prisma.cashShiftCountCorrection.count({ where: { shiftId: outsideClosedId } })).toBe(0);
  });

  it('quien no supervisa (el cajero de ese turno): FORBIDDEN y nada escrito', async () => {
    await seed();
    const before = await prisma.cashShiftCountCorrection.count({ where: { shiftId: closedId } });
    const message = await rejectionOf(
      correctCashShiftCountService({ shiftId: closedId, storeId: STORE_ID, correctedCountedCash: 1, reason: 'x' }, cashierActor(userIds.cashier)),
    );
    expect(message).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect(await prisma.cashShiftCountCorrection.count({ where: { shiftId: closedId } })).toBe(before);
  });

  it('dos correcciones a la vez: entran las dos, encadenadas (una espera a la otra en el turno)', async () => {
    await seed();
    const current = (await getCashShiftDetailData(closedId, STORE_ID))?.difference.effectiveCountedCash;
    expect(current).toBe(14800);

    const results = await Promise.allSettled([
      correctCashShiftCountService({ shiftId: closedId, storeId: STORE_ID, correctedCountedCash: 14100, reason: 'a' }, supervisorActor(userIds.supervisor)),
      correctCashShiftCountService(
        { shiftId: closedId, storeId: STORE_ID, correctedCountedCash: 14200, reason: 'b' },
        { userId: ownerId, isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true },
      ),
    ]);
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled']);

    const fulfilled = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
    const first = fulfilled.find((value) => value.previousCountedCash === 14800);
    const second = fulfilled.find((value) => value !== first);
    // Invariant: one took the count in force, the other took the first one's
    expect(first).toBeDefined();
    expect(second?.previousCountedCash).toBe(first?.correctedCountedCash);
    expect(await prisma.cashShiftCountCorrection.count({ where: { shiftId: closedId } })).toBe(4);
    // The original close count is still there
    expect((await prisma.cashShift.findUniqueOrThrow({ where: { id: closedId } })).closingCountedCash?.toNumber()).toBe(14000);
  });
});

describe('detalle: solo el dueño y quien supervisa lo leen', () => {
  let cashierOpenId: string;
  let cashierClosedId: string;
  let otherOpenId: string;
  let previousId: string;
  let outsideShiftId: string;
  const betweenMovementIds = {} as Record<'inside' | 'beforePrevious' | 'otherRegister', string>;

  const seed = once(async () => {
    await resetShifts();
    const now = Date.now();
    // Caja 1: a previous shift closed 6 h ago, then a withdrawal with the register free, then the cashier's closed shift
    previousId = await createShift({
      registerId: register1Id,
      branchId: centroId,
      userId: userIds.other,
      openedAt: new Date(now - 10 * HOUR),
      closed: { closedAt: new Date(now - 6 * HOUR), expected: 3000, counted: 3000 },
    });
    const between = (registerId: string, createdAt: Date, amount: number) =>
      prisma.cashMovement.create({
        data: {
          storeId: STORE_ID,
          registerId,
          shiftId: null,
          type: 'EXPENSE',
          category: 'OWNER_WITHDRAWAL',
          amount,
          reason: 'retiro con la caja libre',
          createdByUserId: ownerId,
          createdAt,
        },
      });
    betweenMovementIds.beforePrevious = (await between(register1Id, new Date(now - 7 * HOUR), 50)).id;
    betweenMovementIds.inside = (await between(register1Id, new Date(now - 5 * HOUR), 1000)).id;
    betweenMovementIds.otherRegister = (await between(register3Id, new Date(now - 5 * HOUR), 70)).id;
    cashierClosedId = await createShift({
      registerId: register1Id,
      branchId: centroId,
      userId: userIds.cashier,
      openedAt: new Date(now - 4 * HOUR),
      closed: { closedAt: new Date(now - 3 * HOUR), expected: 2000, counted: 2100, revealedCountedCash: 1900, previousShiftId: previousId },
    });
    // The cashier's own open shift (Caja 2) and someone else's open shift (Caja 3)
    cashierOpenId = await createShift({ registerId: register2Id, branchId: centroId, userId: userIds.cashier, openedAt: new Date(now - 2 * HOUR) });
    otherOpenId = await createShift({ registerId: register3Id, branchId: norteId, userId: userIds.other, openedAt: new Date(now - HOUR) });
    outsideShiftId = await createShift({
      storeId: outsideStoreId,
      registerId: outsideRegisterId,
      branchId: outsideBranchId,
      userId: userIds.supervisor,
      openedAt: new Date(now - HOUR),
    });
  });

  it('el cajero NO lee el detalle de su propio turno abierto (opción (c))', async () => {
    await seed();
    expect(await detailAs(userIds.cashier, cashierOpenId)).toBeNull();
  });

  it('el cajero tampoco lee su turno cerrado ni el turno de otro', async () => {
    await seed();
    expect(await detailAs(userIds.cashier, cashierClosedId)).toBeNull();
    expect(await detailAs(userIds.cashier, otherOpenId)).toBeNull();
  });

  it('el supervisor lee el turno abierto de otro y un turno cerrado', async () => {
    await seed();
    const open = await detailAs(userIds.supervisor, otherOpenId);
    expect(open).toMatchObject({ shiftId: otherOpenId, status: 'OPEN', registerName: 'Caja 3', cashierName: 'Persona other' });
    const closed = await detailAs(userIds.supervisor, cashierClosedId);
    expect(closed).toMatchObject({ shiftId: cashierClosedId, status: 'CLOSED' });
  });

  it('el dueño siempre lo lee', async () => {
    await seed();
    expect((await detailAs(ownerId, cashierOpenId))?.shiftId).toBe(cashierOpenId);
    expect((await detailAs(ownerId, cashierClosedId))?.shiftId).toBe(cashierClosedId);
  });

  it('un turno de otra tienda es null también para un supervisor (aunque trabaje en las dos)', async () => {
    await seed();
    expect(await detailAs(userIds.supervisor, outsideShiftId)).toBeNull();
    // Read from the store it belongs to, the same supervisor does see it
    expect((await detailAs(userIds.supervisor, outsideShiftId, OUTSIDE_SUBDOMAIN))?.shiftId).toBe(outsideShiftId);
  });

  it('un id que no existe: null, igual que sin permiso', async () => {
    await seed();
    expect(await detailAs(ownerId, 'shift-that-does-not-exist')).toBeNull();
  });

  it('el detalle trae el primer conteo y los movimientos entre turnos de esa caja (entre el cierre anterior y la apertura)', async () => {
    await seed();
    const detail = await detailAs(ownerId, cashierClosedId);
    expect(detail?.revealedCountedCash).toBe(1900);
    expect(detail?.closingCountedCash).toBe(2100);
    expect(detail?.betweenShiftMovements.map((movement) => movement.id)).toEqual([betweenMovementIds.inside]);
    expect(detail?.betweenShiftMovements[0]).toMatchObject({ category: 'OWNER_WITHDRAWAL', amount: 1000, createdByName: 'Dueña' });
  });
});
