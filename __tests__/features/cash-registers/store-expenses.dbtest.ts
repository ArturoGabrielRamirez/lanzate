/**
 * Gastos fuera de caja — contra la base de pruebas (cash registers stage 18,
 * spec §4.15, §8; tasks.md stage 18)
 *
 * The services are called directly (same pattern as
 * `cash-registers-admin.dbtest.ts`): `requireAuth` and
 * `requireStoreAccessForAction` need a Next request; the permission
 * (`can_view_reports`) lives in the action and is covered by
 * `store-expense-actions.test.ts`.
 *
 * - create without a branch (the whole store) and with one: the row, the
 *   amount, `spentAt` at 00:00 ART of the day, who created it, the activity
 *   log `STORE_EXPENSE_CREATED`;
 * - an archived branch and a branch of another store: rejected with
 *   `errors.branch.notFound`, nothing written;
 * - race (spec §8): an archive that holds the branch `FOR UPDATE` while the
 *   expense is being created → the expense waits and then sees it archived;
 * - the balance (criterion of done): each expense enters the result by its
 *   category ("Gastos del local", "Adelanto de sueldo" and "Otro" subtract as
 *   "fuera de caja"; "Pago a proveedor" and "Retiro del dueño" only in the
 *   info block), without costs no expense line; the branch filter keeps that
 *   branch's and drops the whole store's; a day outside the period is out;
 * - void: leaves the totals and the result, stays in the list as void with
 *   its reason; again → `STORE_EXPENSE_ALREADY_VOIDED`; another store's
 *   expense (or one that doesn't exist) → `storeExpenseNotFound`; two voids at once → one wins, the other is
 *   "already voided", the row keeps the winner's reason.
 *
 * Creates and deletes real rows: runs only with `bun run test:db`
 * (agent-os/test-database.md). Own owner (`cash-store-expenses-owner@test.com`).
 * The main store uses the release flag's fixed id
 * (`CASH_REGISTERS_PREVIEW_STORE_IDS[0]`, as every cash-registers dbtest: the
 * services check the flag); the other store gets a generated id. Everything
 * is cleaned filtering by that owner, never by a value that could be
 * undefined; no query runs in an `afterEach`.
 */

import { AccountType } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { balanceFiltersSchema } from '@/features/cash-registers/schemas/balance-filters.schema';
import { createStoreExpenseService } from '@/features/cash-registers/services/create-store-expense.service';
import { getBalanceReportService, resolveBalanceFilters } from '@/features/cash-registers/services/get-balance-report.service';
import { voidStoreExpenseService } from '@/features/cash-registers/services/void-store-expense.service';
import type { BalanceReport, CreateStoreExpenseInput } from '@/features/cash-registers/types/cash-registers.types';
import { ACTIVITY_ACTIONS } from '@/features/global/constants/activity-log.constants';
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { prisma } from '@/lib/prisma';

setDefaultTimeout(60000);

const OWNER_EMAIL = 'cash-store-expenses-owner@test.com';
const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const NOW = new Date('2026-11-15T13:00:00Z');

let ownerId: string;
let centroId: string;
let norteId: string;
let archivedId: string;
let otherStoreId: string;
let otherBranchId: string;

/** Only this owner's stores: never a filter that could be undefined. */
const ownStores = { store: { owner: { email: OWNER_EMAIL } } } as const;

async function cleanup() {
  await prisma.activityLog.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.storeExpense.deleteMany({ where: ownStores });
  await prisma.storeCashSettings.deleteMany({ where: ownStores });
  await prisma.branch.deleteMany({ where: ownStores });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } });
}

/** A lazy seed that runs once, from the first test that needs it. */
function once(run: () => Promise<void>): () => Promise<void> {
  let pending: Promise<void> | null = null;
  return () => (pending ??= run());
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

function input(overrides: Partial<CreateStoreExpenseInput> = {}): CreateStoreExpenseInput {
  return {
    storeId: STORE_ID,
    branchId: null,
    category: 'STORE_EXPENSE',
    amount: 300000,
    reason: 'Alquiler',
    description: null,
    receiptUrl: null,
    spentAt: '2026-11-12',
    ...overrides,
  };
}

async function report(raw: Record<string, string> = {}): Promise<BalanceReport> {
  const filters = resolveBalanceFilters(balanceFiltersSchema.cast({ from: '2026-11-10', to: '2026-11-15', ...raw }, { stripUnknown: true }), NOW);
  return getBalanceReportService(STORE_ID, filters);
}

/** The fire-and-forget activity log, polled for a bounded time (it is written after the transaction). */
async function waitForLog(entityId: string, action: string) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const log = await prisma.activityLog.findFirst({ where: { entityId, action, user: { email: OWNER_EMAIL } } });
    if (log) return log;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return null;
}

beforeAll(async () => {
  await cleanup();

  const owner = await prisma.user.create({
    data: { email: OWNER_EMAIL, username: 'cashstoreexpensesowner', supabaseId: 'cash-store-expenses-owner' },
  });
  ownerId = owner.id;
  await prisma.subscription.create({ data: { userId: ownerId, accountType: AccountType.ENTERPRISE } });

  await prisma.store.create({ data: { id: STORE_ID, name: 'Cash Store Expenses', subdomain: 'cash-store-expenses-test', ownerId } });
  centroId = (await prisma.branch.create({ data: { name: 'Centro', storeId: STORE_ID, isMain: true } })).id;
  norteId = (await prisma.branch.create({ data: { name: 'Norte', storeId: STORE_ID } })).id;
  archivedId = (await prisma.branch.create({ data: { name: 'Vieja', storeId: STORE_ID, deletedAt: new Date('2026-11-01') } })).id;

  const otherStore = await prisma.store.create({
    data: { name: 'Cash Store Expenses Other', subdomain: 'cash-store-expenses-other-test', ownerId },
  });
  otherStoreId = otherStore.id;
  otherBranchId = (await prisma.branch.create({ data: { name: 'Ajena', storeId: otherStoreId, isMain: true } })).id;
});

afterAll(async () => {
  // Let the last fire-and-forget activity logs land before deleting their user
  await new Promise((resolve) => setTimeout(resolve, 300));
  await cleanup();
});

describe('crear', () => {
  it('sin sucursal (toda la tienda): fila con branchId null, 00:00 ART del día, quién la cargó y el historial de actividad', async () => {
    const created = await createStoreExpenseService(
      input({ reason: 'Alquiler noviembre', description: 'Transferencia', receiptUrl: 'https://x.supabase.co/r.jpg' }),
      { userId: ownerId },
    );

    const row = await prisma.storeExpense.findUniqueOrThrow({ where: { id: created.id } });
    expect(row.storeId).toBe(STORE_ID);
    expect(row.branchId).toBeNull();
    expect(row.category).toBe('STORE_EXPENSE');
    expect(row.amount.toNumber()).toBe(300000);
    expect(row.spentAt.toISOString()).toBe('2026-11-12T03:00:00.000Z');
    expect(row.createdByUserId).toBe(ownerId);
    expect(row.description).toBe('Transferencia');
    expect(row.receiptUrl).toBe('https://x.supabase.co/r.jpg');
    expect(row.voidedAt).toBeNull();
    expect(created.amount).toBe(300000);

    const log = await waitForLog(created.id, ACTIVITY_ACTIONS.STORE_EXPENSE_CREATED);
    expect(log?.storeId).toBe(STORE_ID);
  });

  it('con sucursal: queda en esa sucursal', async () => {
    const created = await createStoreExpenseService(
      input({ branchId: centroId, category: 'SALARY_ADVANCE', amount: 20000, reason: 'Adelanto Ana' }),
      { userId: ownerId },
    );

    const row = await prisma.storeExpense.findUniqueOrThrow({ where: { id: created.id } });
    expect(row.branchId).toBe(centroId);
    expect(row.amount.toNumber()).toBe(20000);
  });

  it('en una sucursal archivada: rechaza con errors.branch.notFound y no escribe nada', async () => {
    const before = await prisma.storeExpense.count({ where: { storeId: STORE_ID } });

    const error = await rejectionOf(createStoreExpenseService(input({ branchId: archivedId, reason: 'No va' }), { userId: ownerId }));

    expect(error).toBe(BRANCH_ERROR_MESSAGES.NOT_FOUND);
    expect(await prisma.storeExpense.count({ where: { storeId: STORE_ID } })).toBe(before);
  });

  it('con una sucursal de otra tienda: rechaza igual, sin escribir en ninguna de las dos', async () => {
    const before = await prisma.storeExpense.count({ where: ownStores });

    const error = await rejectionOf(createStoreExpenseService(input({ branchId: otherBranchId, reason: 'No va' }), { userId: ownerId }));

    expect(error).toBe(BRANCH_ERROR_MESSAGES.NOT_FOUND);
    expect(await prisma.storeExpense.count({ where: ownStores })).toBe(before);
  });

  it('carrera con un archivado (spec §8): el gasto espera el FOR UPDATE de la sucursal y después la ve archivada', async () => {
    const raceBranchId = (await prisma.branch.create({ data: { name: 'Carrera', storeId: STORE_ID } })).id;

    let markLocked = () => {};
    const locked = new Promise<void>((resolve) => {
      markLocked = resolve;
    });
    let releaseArchive = () => {};
    const archiveGate = new Promise<void>((resolve) => {
      releaseArchive = resolve;
    });

    const archive = prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM branches WHERE id = ${raceBranchId} FOR UPDATE`;
      markLocked();
      await archiveGate;
      await tx.branch.update({ where: { id: raceBranchId }, data: { deletedAt: new Date() } });
    });

    await locked;
    const expense = createStoreExpenseService(input({ branchId: raceBranchId, reason: 'Carrera' }), { userId: ownerId });
    // Give the expense time to reach the branch lock and wait there
    await new Promise((resolve) => setTimeout(resolve, 500));
    releaseArchive();

    const [archiveResult, expenseResult] = await Promise.allSettled([archive, expense]);

    expect(archiveResult.status).toBe('fulfilled');
    expect(expenseResult.status).toBe('rejected');
    expect((expenseResult as PromiseRejectedResult).reason.message).toBe(BRANCH_ERROR_MESSAGES.NOT_FOUND);
    // Invariant: no expense in a branch that is archived
    expect(await prisma.storeExpense.count({ where: { branchId: raceBranchId, storeId: STORE_ID } })).toBe(0);
  });
});

let centroOtherId: string;

/**
 * The balance's expenses, seeded from the first test that needs them, not a
 * nested `beforeAll` (with bun 1.2.2 nested hooks ran before the earlier
 * blocks' tests, see cash-shift-history.dbtest.ts). Already created by
 * "crear": STORE_EXPENSE 300000 (whole store, 12th) and SALARY_ADVANCE 20000
 * (Centro, 12th).
 */
const seed = once(async () => {
  centroOtherId = (
    await createStoreExpenseService(input({ branchId: centroId, category: 'OTHER_EXPENSE', amount: 1500.5, reason: 'Otro' }), {
      userId: ownerId,
    })
  ).id;
  await createStoreExpenseService(input({ branchId: norteId, category: 'SUPPLIER_PAYMENT', amount: 15000, reason: 'Proveedor' }), {
    userId: ownerId,
  });
  await createStoreExpenseService(input({ category: 'OWNER_WITHDRAWAL', amount: 25000, reason: 'Retiro', spentAt: '2026-11-15' }), {
    userId: ownerId,
  });
  // Outside the period
  await createStoreExpenseService(input({ amount: 999, reason: 'Fuera del período', spentAt: '2026-11-09' }), { userId: ownerId });
});

describe('en el balance según su categoría (criterio de terminado)', () => {

  it('con costos: restan "Gastos del local", "Adelanto de sueldo" y "Otro" como fuera de caja; proveedor y retiro solo como información', async () => {
    await seed();
    const r = await report();

    const expenseLines = r.resultWithCosts.lines.filter((line) => line.kind === 'EXPENSE');
    expect(expenseLines).toEqual([
      { kind: 'EXPENSE', category: 'STORE_EXPENSE', source: 'OUTSIDE', amount: -300000 },
      { kind: 'EXPENSE', category: 'SALARY_ADVANCE', source: 'OUTSIDE', amount: -20000 },
      { kind: 'EXPENSE', category: 'OTHER_EXPENSE', source: 'OUTSIDE', amount: -1500.5 },
    ]);
    expect(r.resultWithCosts.total).toBe(-321500.5);
    expect(r.resultWithCosts.info).toEqual([
      { category: 'SUPPLIER_PAYMENT', source: 'OUTSIDE', treatment: 'INFO_ALREADY_IN_COST', amount: 15000 },
      { category: 'OWNER_WITHDRAWAL', source: 'OUTSIDE', treatment: 'INFO_CASH_OUT', amount: 25000 },
    ]);
  });

  it('sin costos: ninguna línea de gasto, el bloque de información igual', async () => {
    await seed();
    const r = await report();

    expect(r.resultWithoutCosts.lines.some((line) => line.kind === 'EXPENSE')).toBe(false);
    expect(r.resultWithoutCosts.total).toBe(0);
    expect(r.resultWithoutCosts.info).toHaveLength(2);
  });

  it('el flujo suma los cinco del período; la lista los trae uno por uno, del día más nuevo al más viejo', async () => {
    await seed();
    const r = await report();

    expect(r.flow.storeExpensesTotal).toBe(361500.5);
    expect(r.storeExpenseItems.map((item) => item.reason)).not.toContain('Fuera del período');
    expect(r.storeExpenseItems).toHaveLength(5);
    expect(r.storeExpenseItems[0].spentDay).toBe('2026-11-15');
    expect(r.storeExpenseItems.every((item, i, all) => i === 0 || all[i - 1].spentDay >= item.spentDay)).toBe(true);
    const whole = r.storeExpenseItems.find((item) => item.category === 'STORE_EXPENSE');
    expect(whole?.branchName).toBeNull();
    expect(whole?.receiptUrl).toBe('https://x.supabase.co/r.jpg');
    expect(r.storeExpenseItems.find((item) => item.category === 'SALARY_ADVANCE')?.branchName).toBe('Centro');
  });

  it('filtro de sucursal: solo los de esa sucursal (el de toda la tienda no es de ninguna)', async () => {
    await seed();
    const r = await report({ branchId: centroId });

    expect(r.storeExpenseItems.map((item) => item.category).sort()).toEqual(['OTHER_EXPENSE', 'SALARY_ADVANCE']);
    expect(r.resultWithCosts.lines.filter((line) => line.kind === 'EXPENSE').map((line) => line.amount)).toEqual([-20000, -1500.5]);
    expect(r.resultWithCosts.info).toEqual([]);
  });

  it('otra tienda no ve nada de esta', async () => {
    await seed();
    const filters = resolveBalanceFilters(balanceFiltersSchema.cast({ from: '2026-11-10', to: '2026-11-15' }, { stripUnknown: true }), NOW);
    const other = await getBalanceReportService(otherStoreId, filters);

    expect(other.storeExpenseItems).toEqual([]);
    expect(other.flow.storeExpensesTotal).toBe(0);
  });
});

/**
 * A top-level block after the balance one, not nested in it: bun 1.2.2 runs a
 * nested block's tests before its parent's own tests, so a nested "anular"
 * voided "Otro" and added the other store's expense before the balance read
 * them.
 */
describe('anular', () => {
  it('deja de restar y de sumar, y queda en la lista como anulado con su motivo y el historial', async () => {
    await seed();
    await voidStoreExpenseService({ expenseId: centroOtherId, storeId: STORE_ID, reason: 'Cargado dos veces' }, { userId: ownerId });

    const row = await prisma.storeExpense.findUniqueOrThrow({ where: { id: centroOtherId } });
    expect(row.voidedAt).not.toBeNull();
    expect(row.voidedByUserId).toBe(ownerId);
    expect(row.voidReason).toBe('Cargado dos veces');

    const r = await report();
    expect(r.resultWithCosts.lines.some((line) => line.kind === 'EXPENSE' && line.category === 'OTHER_EXPENSE')).toBe(false);
    expect(r.resultWithCosts.total).toBe(-320000);
    expect(r.flow.storeExpensesTotal).toBe(360000);
    const listed = r.storeExpenseItems.find((item) => item.id === centroOtherId);
    expect(listed?.voidedAt).not.toBeNull();
    expect(listed?.voidReason).toBe('Cargado dos veces');

    expect(await waitForLog(centroOtherId, ACTIVITY_ACTIONS.STORE_EXPENSE_VOIDED)).not.toBeNull();
  });

  it('anular de nuevo: STORE_EXPENSE_ALREADY_VOIDED, sin pisar el motivo', async () => {
    await seed();
    const error = await rejectionOf(
      voidStoreExpenseService({ expenseId: centroOtherId, storeId: STORE_ID, reason: 'Otro motivo' }, { userId: ownerId }),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_ALREADY_VOIDED);
    expect((await prisma.storeExpense.findUniqueOrThrow({ where: { id: centroOtherId } })).voidReason).toBe('Cargado dos veces');
  });

  it('un gasto de OTRA tienda anulado desde esta: storeExpenseNotFound, sin tocarlo; uno que no existe, igual', async () => {
    await seed();
    // Inserted straight: the other store is outside the release flag, so its own service would refuse
    const foreign = await prisma.storeExpense.create({
      data: {
        storeId: otherStoreId,
        category: 'STORE_EXPENSE',
        amount: 10,
        reason: 'De la otra tienda',
        spentAt: new Date('2026-11-12T03:00:00Z'),
        createdByUserId: ownerId,
      },
    });

    const error = await rejectionOf(
      voidStoreExpenseService({ expenseId: foreign.id, storeId: STORE_ID, reason: 'x' }, { userId: ownerId }),
    );
    const missing = await rejectionOf(
      voidStoreExpenseService({ expenseId: 'does-not-exist', storeId: STORE_ID, reason: 'x' }, { userId: ownerId }),
    );

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_NOT_FOUND);
    expect(missing).toBe(CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_NOT_FOUND);
    expect((await prisma.storeExpense.findUniqueOrThrow({ where: { id: foreign.id } })).voidedAt).toBeNull();
  });

  it('dos anulaciones a la vez: una gana, la otra "ya anulado"; queda el motivo de la ganadora', async () => {
    await seed();
    const target = await createStoreExpenseService(input({ amount: 77, reason: 'Doble anulación' }), { userId: ownerId });

    const results = await Promise.allSettled([
      voidStoreExpenseService({ expenseId: target.id, storeId: STORE_ID, reason: 'Motivo A' }, { userId: ownerId }),
      voidStoreExpenseService({ expenseId: target.id, storeId: STORE_ID, reason: 'Motivo B' }, { userId: ownerId }),
    ]);

    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const rejected = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_ALREADY_VOIDED);

    const row = await prisma.storeExpense.findUniqueOrThrow({ where: { id: target.id } });
    const winner = results[0].status === 'fulfilled' ? 'Motivo A' : 'Motivo B';
    expect(row.voidReason).toBe(winner);
  });
});
