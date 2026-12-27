/**
 * Balance general — against the test database (cash registers stage 17,
 * spec §4.14; tasks.md stage 17)
 *
 * `getBalanceReportService` with the filters the page resolves
 * (`balanceFiltersSchema` → `resolveBalanceFilters`), over real rows:
 * - payments of several days, two branches and the three groups ("en cajas",
 *   "sin caja", "cobros online"); one on an open shift counts "en cajas";
 *   23:30 ART counts on its day; 23:59 ART of the day before and 00:00 ART of
 *   the day after are outside; a non-captured payment and another store's
 *   payment never count;
 * - refunds by `processedAt` and medium (drawer, outside, MP), a pending one
 *   left out;
 * - movements per category, a voided one and one outside the period left out,
 *   "Retirar efectivo" (no shift) on its own line;
 * - differences per Argentine closing day, branch, register and cashier, an
 *   uncounted shift counted apart, an anonymized cashier without a name; they
 *   match the shift history (`listCashShiftsData`) for the same days;
 * - off-drawer expenses (voided and out of period left out);
 * - the result over the COMPLETED orders created in the period: sales without
 *   taxes, refunds without their tax part, cost minus restocked, estimated
 *   costs, P4 (a) lines and the information block;
 * - branch filter: a payment with a shift belongs to the shift's branch, one
 *   without to its order's branch; the result is the branch's orders;
 * - register and cashier filters narrow the cash flow, never the result;
 * - an id of another store as a filter returns nothing.
 * Regression of review 1, finding 6 (`getCashierNamesData`): the stage 13
 * history and its cashier filter keep their names (anonymized → null).
 *
 * Creates and deletes real rows: runs only with `bun run test:db`
 * (agent-os/test-database.md). Own owner (`cash-balance-owner@test.com`) and
 * its two stores (ids generated, not the release flag's fixed one: the
 * service does not look at the flag). Everything is cleaned filtering by that
 * owner's stores, never by a value that could be undefined. Rows are inserted
 * straight with `prisma` (as in cash-shift-history.dbtest.ts): what is tested
 * is the reading.
 */

import { AccountType, Prisma } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test';

import { getCashierNamesData } from '@/features/cash-registers/data/get-cashier-names.data';
import { listCashShiftCashiersData } from '@/features/cash-registers/data/list-cash-shift-cashiers.data';
import { listCashShiftsData } from '@/features/cash-registers/data/list-cash-shifts.data';
import { balanceFiltersSchema } from '@/features/cash-registers/schemas/balance-filters.schema';
import { getBalanceReportService, resolveBalanceFilters } from '@/features/cash-registers/services/get-balance-report.service';
import type { BalanceReport } from '@/features/cash-registers/types/cash-registers.types';
import { endOfDayInTimeZone, startOfDayInTimeZone } from '@/features/global/utils/time-zone';
import { prisma } from '@/lib/prisma';

setDefaultTimeout(60000);

const OWNER_EMAIL = 'cash-balance-owner@test.com';
const USER_EMAILS = {
  ana: 'cash-balance-ana@test.com',
  beto: 'cash-balance-beto@test.com',
  gone: 'cash-balance-gone@test.com',
} as const;
type UserKey = keyof typeof USER_EMAILS;

const SUBDOMAIN = 'cash-balance-test-store';
const OTHER_SUBDOMAIN = 'cash-balance-other-test-store';
const NOW = new Date('2026-11-15T13:00:00Z');

let ownerId: string;
const userIds = {} as Record<UserKey, string>;
let storeId: string;
let centroId: string;
let norteId: string;
let c1: string; // Caja 1, Centro
let c2: string; // Caja 2, Centro
let n1: string; // Caja Norte
let otherStoreId: string;
let otherBranchId: string;
let productId: string;
let saleNumber = 1;
let mpId = 1;

/** Only this owner's stores: never a filter that could be undefined. */
const ownStores = { store: { owner: { email: OWNER_EMAIL } } } as const;
const ownOrders = { order: ownStores } as const;

async function cleanup() {
  await prisma.orderRefundItem.deleteMany({ where: { refund: ownOrders } });
  await prisma.orderRefund.deleteMany({ where: ownOrders });
  await prisma.orderItem.deleteMany({ where: ownOrders });
  await prisma.orderFulfillment.deleteMany({ where: ownOrders });
  await prisma.orderPayment.deleteMany({ where: ownOrders });
  await prisma.order.deleteMany({ where: ownStores });
  await prisma.product.deleteMany({ where: ownStores });
  await prisma.storeExpense.deleteMany({ where: ownStores });
  await prisma.cashMovement.deleteMany({ where: ownStores });
  // Cascades to adjustments and count corrections
  await prisma.cashShift.deleteMany({ where: ownStores });
  await prisma.cashRegister.deleteMany({ where: ownStores });
  await prisma.storeCashSettings.deleteMany({ where: ownStores });
  await prisma.branch.deleteMany({ where: ownStores });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, ...Object.values(USER_EMAILS)] } } });
}

async function createShift(input: {
  registerId: string;
  branchId: string;
  userId: string;
  openedAt: string;
  closed?: { closedAt: string; expected: number; counted: number | null };
}): Promise<string> {
  const closed = input.closed;
  const data: Prisma.CashShiftUncheckedCreateInput = {
    storeId,
    branchId: input.branchId,
    registerId: input.registerId,
    openedByUserId: input.userId,
    openedAt: new Date(input.openedAt),
    openingExpectedCash: 0,
    openingCountedCash: 0,
    status: closed ? 'CLOSED' : 'OPEN',
    ...(closed
      ? {
          closedAt: new Date(closed.closedAt),
          closedByUserId: input.userId,
          closeKind: closed.counted === null ? ('AUTO_EMPLOYEE_DEACTIVATED' as const) : ('COUNTED' as const),
          closingExpectedCash: closed.expected,
          closingCountedCash: closed.counted,
          closingDifference: closed.counted === null ? null : closed.counted - closed.expected,
          leftInRegister: closed.counted,
        }
      : {}),
  };
  return (await prisma.cashShift.create({ data })).id;
}

async function createOrder(input: {
  branchId: string;
  createdAt: string;
  total: number;
  tax?: number;
  channel?: 'POS' | 'STOREFRONT';
  status?: 'COMPLETED' | 'OPEN';
  store?: string;
}): Promise<string> {
  const order = await prisma.order.create({
    data: {
      storeId: input.store ?? storeId,
      branchId: input.branchId,
      channel: input.channel ?? 'POS',
      saleNumber: saleNumber++,
      subtotal: new Prisma.Decimal(input.total - (input.tax ?? 0)),
      taxTotal: new Prisma.Decimal(input.tax ?? 0),
      total: new Prisma.Decimal(input.total),
      lifecycleStatus: input.status ?? 'COMPLETED',
      createdAt: new Date(input.createdAt),
    },
  });
  return order.id;
}

async function createPayment(input: {
  orderId: string;
  amount: number;
  paidAt: string;
  shiftId?: string | null;
  method?: 'CASH' | 'MERCADOPAGO';
  status?: 'CAPTURED' | 'PENDING';
}): Promise<string> {
  const method = input.method ?? 'CASH';
  const payment = await prisma.orderPayment.create({
    data: {
      orderId: input.orderId,
      method,
      ...(method === 'MERCADOPAGO' ? { provider: 'MERCADOPAGO' as const, mpPaymentId: `cash-balance-mp-${mpId++}`, mpStatus: 'approved' } : {}),
      status: input.status ?? 'CAPTURED',
      amount: new Prisma.Decimal(input.amount),
      paidAt: new Date(input.paidAt),
      cashShiftId: input.shiftId ?? null,
    },
  });
  return payment.id;
}

async function createItem(orderId: string, branchId: string, quantity: number, unitPrice: number, cost: number | null): Promise<string> {
  const fulfillment = await prisma.orderFulfillment.create({ data: { orderId, type: 'PICKUP', branchId } });
  const item = await prisma.orderItem.create({
    data: {
      orderId,
      productId,
      quantity,
      currency: 'ARS',
      unitPrice: new Prisma.Decimal(unitPrice),
      price: new Prisma.Decimal(unitPrice),
      productNameSnapshot: 'Yerba',
      costSnapshot: cost === null ? null : new Prisma.Decimal(cost),
      lineSubtotal: new Prisma.Decimal(unitPrice * quantity),
      lineTotal: new Prisma.Decimal(unitPrice * quantity),
      fulfillmentId: fulfillment.id,
    },
  });
  return item.id;
}

async function createMovement(input: {
  registerId: string;
  shiftId: string | null;
  type?: 'EXPENSE' | 'INCOME';
  category: Prisma.CashMovementUncheckedCreateInput['category'];
  amount: number;
  createdAt: string;
  voided?: boolean;
}) {
  await prisma.cashMovement.create({
    data: {
      storeId,
      registerId: input.registerId,
      shiftId: input.shiftId,
      type: input.type ?? 'EXPENSE',
      category: input.category,
      amount: new Prisma.Decimal(input.amount),
      reason: 'test',
      createdByUserId: ownerId,
      createdAt: new Date(input.createdAt),
      ...(input.voided ? { voidedAt: new Date(input.createdAt), voidedByUserId: ownerId, voidReason: 'test' } : {}),
    },
  });
}

async function createExpense(input: { branchId: string | null; category: 'STORE_EXPENSE' | 'OTHER_EXPENSE'; amount: number; spentAt: string; voided?: boolean }) {
  await prisma.storeExpense.create({
    data: {
      storeId,
      branchId: input.branchId,
      category: input.category,
      amount: new Prisma.Decimal(input.amount),
      reason: 'test',
      spentAt: new Date(input.spentAt),
      createdByUserId: ownerId,
      ...(input.voided ? { voidedAt: new Date(input.spentAt), voidedByUserId: ownerId, voidReason: 'test' } : {}),
    },
  });
}

/** The balance as the page builds it from the URL. */
async function balance(raw: Record<string, unknown>, onStore = () => storeId): Promise<BalanceReport> {
  const filters = resolveBalanceFilters(balanceFiltersSchema.cast(raw, { stripUnknown: true }), NOW);
  return getBalanceReportService(onStore(), filters);
}

const PERIOD = { from: '2026-11-10', to: '2026-11-12' } as const;

const shifts = {} as Record<'sA' | 'sB' | 'sC' | 'sD' | 'sBefore' | 'sAfter', string>;

beforeAll(async () => {
  await cleanup();

  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'cashbalanceowner', supabaseId: 'cash-balance-owner' } });
  ownerId = owner.id;
  await prisma.subscription.create({ data: { userId: ownerId, accountType: AccountType.ENTERPRISE } });
  for (const key of Object.keys(USER_EMAILS) as UserKey[]) {
    const user = await prisma.user.create({
      data: {
        email: USER_EMAILS[key],
        username: `cashbalance${key}`,
        supabaseId: `cash-balance-${key}`,
        displayName: key === 'ana' ? 'Ana' : key === 'gone' ? 'Usuario eliminado' : null,
        isAnonymized: key === 'gone',
      },
    });
    userIds[key] = user.id;
  }

  storeId = (await prisma.store.create({ data: { name: 'Cash Balance Store', subdomain: SUBDOMAIN, ownerId } })).id;
  centroId = (await prisma.branch.create({ data: { name: 'Centro', storeId, isMain: true } })).id;
  norteId = (await prisma.branch.create({ data: { name: 'Norte', storeId } })).id;
  c1 = (await prisma.cashRegister.create({ data: { storeId, branchId: centroId, name: 'Caja 1' } })).id;
  c2 = (await prisma.cashRegister.create({ data: { storeId, branchId: centroId, name: 'Caja 2' } })).id;
  n1 = (await prisma.cashRegister.create({ data: { storeId, branchId: norteId, name: 'Caja Norte' } })).id;
  await prisma.storeCashSettings.create({ data: { storeId, mode: 'OPTIONAL', closeTolerance: 0, blindClose: true } });
  productId = (await prisma.product.create({ data: { storeId, name: 'Yerba', slug: 'yerba' } })).id;

  const otherStore = await prisma.store.create({ data: { name: 'Cash Balance Other', subdomain: OTHER_SUBDOMAIN, ownerId } });
  otherStoreId = otherStore.id;
  otherBranchId = (await prisma.branch.create({ data: { name: 'Única', storeId: otherStoreId, isMain: true } })).id;

  // ---- Shifts ----
  // sA: Caja 1, Ana, closed 10/11 18:00 ART; expected 1.000, counted 900; −100 CASH adjustment (and an MP one that doesn't count)
  shifts.sA = await createShift({ registerId: c1, branchId: centroId, userId: userIds.ana, openedAt: '2026-11-10T12:00:00Z', closed: { closedAt: '2026-11-10T21:00:00Z', expected: 1000, counted: 900 } });
  await prisma.cashShiftAdjustment.create({ data: { shiftId: shifts.sA, groupId: 'cb-a-cash', kind: 'PAYMENT_VOIDED', method: 'CASH', amount: -100, reason: 'test' } });
  await prisma.cashShiftAdjustment.create({ data: { shiftId: shifts.sA, groupId: 'cb-a-mp', kind: 'PAYMENT_VOIDED', method: 'MERCADOPAGO', amount: -50, reason: 'test' } });
  // sB: Caja 2, Beto, closed 10/11 23:30 ART (11/11 02:30 UTC): its day is the 10th; counted 520 of 500
  shifts.sB = await createShift({ registerId: c2, branchId: centroId, userId: userIds.beto, openedAt: '2026-11-10T20:00:00Z', closed: { closedAt: '2026-11-11T02:30:00Z', expected: 500, counted: 520 } });
  // sC: Caja Norte, anonymized cashier, closed 12/11 10:00 ART without a count
  shifts.sC = await createShift({ registerId: n1, branchId: norteId, userId: userIds.gone, openedAt: '2026-11-12T11:00:00Z', closed: { closedAt: '2026-11-12T13:00:00Z', expected: 3000, counted: null } });
  // sD: Caja 1, Ana, still open
  shifts.sD = await createShift({ registerId: c1, branchId: centroId, userId: userIds.ana, openedAt: '2026-11-12T12:00:00Z' });
  // Closed before and after the period
  shifts.sBefore = await createShift({ registerId: c2, branchId: centroId, userId: userIds.ana, openedAt: '2026-11-09T12:00:00Z', closed: { closedAt: '2026-11-09T20:00:00Z', expected: 100, counted: 50 } });
  shifts.sAfter = await createShift({ registerId: c2, branchId: centroId, userId: userIds.beto, openedAt: '2026-11-13T12:00:00Z', closed: { closedAt: '2026-11-13T15:00:00Z', expected: 100, counted: 10 } });

  // ---- Orders and payments ----
  // o1: Centro, 1.210 with 210 of tax, paid cash in sA; two units at cost 300; half refunded from the drawer, one unit back to stock
  const o1 = await createOrder({ branchId: centroId, createdAt: '2026-11-10T15:00:00Z', total: 1210, tax: 210 });
  await createPayment({ orderId: o1, amount: 1210, paidAt: '2026-11-10T15:00:00Z', shiftId: shifts.sA });
  await createPayment({ orderId: o1, amount: 999, paidAt: '2026-11-10T15:00:00Z', shiftId: shifts.sA, status: 'PENDING' });
  const o1Item = await createItem(o1, centroId, 2, 605, 300);
  const o1Refund = await prisma.orderRefund.create({
    data: { orderId: o1, amount: 605, status: 'SUCCEEDED', processedAt: new Date('2026-11-11T15:00:00Z'), cashSource: 'CASH_DRAWER', cashShiftId: shifts.sA },
  });
  await prisma.orderRefundItem.create({ data: { orderRefundId: o1Refund.id, orderItemId: o1Item, quantity: 1, amount: 605, returnToStock: true } });
  await prisma.orderRefund.create({ data: { orderId: o1, amount: 10, status: 'PENDING', processedAt: new Date('2026-11-11T15:00:00Z'), cashSource: 'CASH_DRAWER' } });

  // o2: Centro, created 10/11 23:00 ART, paid 23:30 ART in sB (11/11 02:30 UTC): the 10th
  const o2 = await createOrder({ branchId: centroId, createdAt: '2026-11-11T02:00:00Z', total: 500 });
  await createPayment({ orderId: o2, amount: 500, paidAt: '2026-11-11T02:30:00Z', shiftId: shifts.sB });

  // o3: Norte, MP in sC (en cajas), one unit without a cost (estimated)
  const o3 = await createOrder({ branchId: norteId, createdAt: '2026-11-12T12:00:00Z', total: 3000 });
  await createPayment({ orderId: o3, amount: 3000, paidAt: '2026-11-12T12:00:00Z', shiftId: shifts.sC, method: 'MERCADOPAGO' });
  await createItem(o3, norteId, 1, 3000, null);

  // o4: Centro, cash without a shift ("sin caja"); 50 refunded outside the drawer
  const o4 = await createOrder({ branchId: centroId, createdAt: '2026-11-11T15:00:00Z', total: 400 });
  await createPayment({ orderId: o4, amount: 400, paidAt: '2026-11-11T15:00:00Z' });
  await prisma.orderRefund.create({ data: { orderId: o4, amount: 50, status: 'SUCCEEDED', processedAt: new Date('2026-11-12T15:00:00Z'), cashSource: 'OUTSIDE_DRAWER' } });

  // o5: Norte, online store, MP without a shift ("cobros online")
  const o5 = await createOrder({ branchId: norteId, createdAt: '2026-11-12T15:00:00Z', total: 2500, channel: 'STOREFRONT' });
  await createPayment({ orderId: o5, amount: 2500, paidAt: '2026-11-12T15:00:00Z', method: 'MERCADOPAGO' });

  // o6: an order of Norte charged at the Centro counter (sA): the payment is Centro's, the sale Norte's
  const o6 = await createOrder({ branchId: norteId, createdAt: '2026-11-10T16:00:00Z', total: 700 });
  await createPayment({ orderId: o6, amount: 700, paidAt: '2026-11-10T16:00:00Z', shiftId: shifts.sA });

  // o10: Centro, cash in the open shift sD
  const o10 = await createOrder({ branchId: centroId, createdAt: '2026-11-12T13:00:00Z', total: 150 });
  await createPayment({ orderId: o10, amount: 150, paidAt: '2026-11-12T13:00:00Z', shiftId: shifts.sD });

  // Outside the period: paid 23:59 ART of the 9th and 00:00 ART of the 13th
  const oBefore = await createOrder({ branchId: centroId, createdAt: '2026-11-09T12:00:00Z', total: 100 });
  await createPayment({ orderId: oBefore, amount: 80, paidAt: '2026-11-10T02:59:59Z' });
  // ...but its MP refund is processed in the period: in the flow, not in the result (its order is from before)
  await prisma.orderRefund.create({
    data: { orderId: oBefore, amount: 100, status: 'SUCCEEDED', processedAt: new Date('2026-11-11T16:00:00Z'), mpRefundId: 'cash-balance-mp-refund-1' },
  });
  const oAfter = await createOrder({ branchId: centroId, createdAt: '2026-11-13T03:00:00Z', total: 90 });
  await createPayment({ orderId: oAfter, amount: 90, paidAt: '2026-11-13T03:00:00Z' });

  // An order still open in the period: its payment counts in the flow, not in the result
  const oOpen = await createOrder({ branchId: centroId, createdAt: '2026-11-11T18:00:00Z', total: 9999, status: 'OPEN' });
  await createPayment({ orderId: oOpen, amount: 1, paidAt: '2026-11-11T18:00:00Z' });

  // Another store's sale in the period
  const oOther = await createOrder({ branchId: otherBranchId, createdAt: '2026-11-11T15:00:00Z', total: 5555, store: otherStoreId });
  await createPayment({ orderId: oOther, amount: 5555, paidAt: '2026-11-11T15:00:00Z' });

  // ---- Movements ----
  await createMovement({ registerId: c1, shiftId: shifts.sA, category: 'STORE_EXPENSE', amount: 100, createdAt: '2026-11-10T18:00:00Z' });
  await createMovement({ registerId: c1, shiftId: shifts.sA, category: 'SUPPLIER_PAYMENT', amount: 200, createdAt: '2026-11-10T18:10:00Z' });
  await createMovement({ registerId: c1, shiftId: shifts.sA, type: 'INCOME', category: 'CHANGE_FUND', amount: 1000, createdAt: '2026-11-10T12:05:00Z' });
  await createMovement({ registerId: c1, shiftId: shifts.sA, category: 'CLOSING_WITHDRAWAL', amount: 800, createdAt: '2026-11-10T21:00:00Z' });
  await createMovement({ registerId: c1, shiftId: shifts.sA, category: 'STORE_EXPENSE', amount: 999, createdAt: '2026-11-10T18:20:00Z', voided: true });
  await createMovement({ registerId: c2, shiftId: shifts.sB, category: 'SALARY_ADVANCE', amount: 300, createdAt: '2026-11-10T22:00:00Z' });
  await createMovement({ registerId: c2, shiftId: null, category: 'OWNER_WITHDRAWAL', amount: 600, createdAt: '2026-11-11T12:00:00Z' });
  await createMovement({ registerId: n1, shiftId: shifts.sC, category: 'OTHER_EXPENSE', amount: 50, createdAt: '2026-11-12T12:30:00Z' });
  await createMovement({ registerId: c2, shiftId: shifts.sAfter, category: 'STORE_EXPENSE', amount: 777, createdAt: '2026-11-13T14:00:00Z' });

  // ---- Off-drawer expenses ----
  await createExpense({ branchId: null, category: 'STORE_EXPENSE', amount: 300000, spentAt: '2026-11-11T15:00:00Z' });
  await createExpense({ branchId: norteId, category: 'OTHER_EXPENSE', amount: 200, spentAt: '2026-11-12T15:00:00Z' });
  await createExpense({ branchId: null, category: 'STORE_EXPENSE', amount: 5000, spentAt: '2026-11-11T15:00:00Z', voided: true });
  await createExpense({ branchId: null, category: 'STORE_EXPENSE', amount: 4000, spentAt: '2026-11-13T03:00:00Z' });
});

afterAll(async () => {
  await cleanup();
});

describe('balance sin filtros', () => {
  it('cobrado por grupo y método: en cajas (con el turno abierto), sin caja y online; nada de afuera del período ni de otra tienda', async () => {
    const report = await balance(PERIOD);
    expect(report.filters).toMatchObject({ from: '2026-11-10', to: '2026-11-12', rangeCapped: false });
    expect(report.flow.collected.map((line) => [line.group, line.method, line.amount, line.count])).toEqual([
      ['REGISTER', 'MERCADOPAGO', 3000, 1],
      ['REGISTER', 'CASH', 2560, 4],
      ['NO_REGISTER', 'CASH', 401, 2],
      ['ONLINE', 'MERCADOPAGO', 2500, 1],
    ]);
    expect(report.flow.collectedTotals).toEqual({ REGISTER: 5560, NO_REGISTER: 401, ONLINE: 2500 });
    expect(report.flow.collectedTotal).toBe(8461);
    expect(report.isEmpty).toBe(false);
    expect(report.hasCashScope).toBe(false);
  });

  it('cobrado por día argentino: el de las 23:30 del 10 cuenta el 10', async () => {
    const report = await balance(PERIOD);
    expect(report.flow.collectedByDay).toEqual([
      { day: '2026-11-10', register: 2410, noRegister: 0, online: 0, total: 2410 },
      { day: '2026-11-11', register: 0, noRegister: 401, online: 0, total: 401 },
      { day: '2026-11-12', register: 3150, noRegister: 0, online: 2500, total: 5650 },
    ]);
  });

  it('devoluciones por medio, por fecha de proceso (la de una orden de antes del período también)', async () => {
    const report = await balance(PERIOD);
    expect(report.flow.refunds).toEqual([
      { medium: 'DRAWER', amount: 605, count: 1 },
      { medium: 'OUTSIDE', amount: 50, count: 1 },
      { medium: 'MERCADOPAGO', amount: 100, count: 1 },
    ]);
    expect(report.flow.refundsTotal).toBe(755);
  });

  it('movimientos por categoría, sin el anulado ni el de afuera del período; "Retirar efectivo" aparte', async () => {
    const report = await balance(PERIOD);
    expect(report.flow.movements.map((line) => [line.type, line.category, line.betweenShifts, line.amount, line.count])).toEqual([
      ['INCOME', 'CHANGE_FUND', false, 1000, 1],
      ['EXPENSE', 'SUPPLIER_PAYMENT', false, 200, 1],
      ['EXPENSE', 'STORE_EXPENSE', false, 100, 1],
      ['EXPENSE', 'SALARY_ADVANCE', false, 300, 1],
      ['EXPENSE', 'OWNER_WITHDRAWAL', true, 600, 1],
      ['EXPENSE', 'CLOSING_WITHDRAWAL', false, 800, 1],
      ['EXPENSE', 'OTHER_EXPENSE', false, 50, 1],
    ]);
  });

  it('diferencias por día de cierre, sucursal, caja y cajero; sin conteo aparte; cajero anonimizado sin nombre', async () => {
    const report = await balance(PERIOD);
    expect(report.flow.differences).toEqual([
      {
        day: '2026-11-12',
        branchName: 'Norte',
        registerName: 'Caja Norte',
        cashierName: null,
        shiftsCount: 1,
        uncountedShifts: 1,
        closingDifference: 0,
        adjustmentsTotal: 0,
        explainedDifference: 0,
        correctionsCount: 0,
      },
      {
        day: '2026-11-10',
        branchName: 'Centro',
        registerName: 'Caja 1',
        cashierName: 'Ana',
        shiftsCount: 1,
        uncountedShifts: 0,
        closingDifference: -100,
        adjustmentsTotal: -100,
        explainedDifference: 0,
        correctionsCount: 0,
      },
      {
        day: '2026-11-10',
        branchName: 'Centro',
        registerName: 'Caja 2',
        cashierName: 'cashbalancebeto',
        shiftsCount: 1,
        uncountedShifts: 0,
        closingDifference: 20,
        adjustmentsTotal: 0,
        explainedDifference: 20,
        correctionsCount: 0,
      },
    ]);
  });

  it('las diferencias cierran con el historial de turnos para los mismos días', async () => {
    const report = await balance(PERIOD);
    const history = await listCashShiftsData({
      storeId,
      search: null,
      searchCashierUserIds: [],
      branchId: null,
      registerId: null,
      cashierUserId: null,
      closedFrom: startOfDayInTimeZone(PERIOD.from),
      closedTo: endOfDayInTimeZone(PERIOD.to),
      skip: 0,
      take: 50,
    });
    expect(history.total).toBe(report.flow.differences.reduce((sum, line) => sum + line.shiftsCount, 0));
    const sum = (values: (number | null)[]) => Math.round(values.reduce<number>((total, value) => total + (value ?? 0), 0) * 100) / 100;
    expect(sum(history.rows.map((row) => row.difference.explainedDifference))).toBe(sum(report.flow.differences.map((line) => line.explainedDifference)));
    expect(sum(history.rows.map((row) => row.difference.closingDifference))).toBe(sum(report.flow.differences.map((line) => line.closingDifference)));
    expect(sum(history.rows.map((row) => row.difference.adjustmentsTotal))).toBe(sum(report.flow.differences.map((line) => line.adjustmentsTotal)));
  });

  it('gastos fuera de caja, sin el anulado ni el de afuera del período', async () => {
    const report = await balance(PERIOD);
    expect(report.flow.storeExpenses).toEqual([
      { category: 'STORE_EXPENSE', amount: 300000, count: 1 },
      { category: 'OTHER_EXPENSE', amount: 200, count: 1 },
    ]);
    expect(report.flow.storeExpensesTotal).toBe(300200);
  });

  it('resultado con costos: órdenes completadas creadas en el período, reembolsos sin su impuesto, costo menos lo devuelto al stock, P4 (a)', async () => {
    const report = await balance(PERIOD);
    // Sales: 1.210 + 500 + 3.000 + 400 + 2.500 + 700 + 150 = 8.460, tax 210 (the open order and the ones outside the period are out)
    // Refunds of those orders: 605 (tax 605 × 210 / 1.210 = 105) + 50; the MP one is of an order from before
    // Cost: 2 × 300 (the unit without a cost adds nothing), minus 1 × 300 back to stock
    expect(report.resultWithCosts.lines).toEqual([
      { kind: 'NET_SALES', amount: 8250 },
      { kind: 'REFUNDS', amount: -550 },
      { kind: 'COST_OF_GOODS', amount: -300 },
      { kind: 'EXPENSE', category: 'STORE_EXPENSE', source: 'DRAWER', amount: -100 },
      { kind: 'EXPENSE', category: 'STORE_EXPENSE', source: 'OUTSIDE', amount: -300000 },
      { kind: 'EXPENSE', category: 'SALARY_ADVANCE', source: 'DRAWER', amount: -300 },
      { kind: 'EXPENSE', category: 'OTHER_EXPENSE', source: 'DRAWER', amount: -50 },
      { kind: 'EXPENSE', category: 'OTHER_EXPENSE', source: 'OUTSIDE', amount: -200 },
    ]);
    expect(report.resultWithCosts.total).toBe(8250 - 550 - 300 - 100 - 300000 - 300 - 50 - 200);
    expect(report.resultWithCosts.hasEstimatedCosts).toBe(true);
    expect(report.resultWithCosts.info).toEqual([
      { category: 'SUPPLIER_PAYMENT', source: 'DRAWER', treatment: 'INFO_ALREADY_IN_COST', amount: 200 },
      { category: 'OWNER_WITHDRAWAL', source: 'BETWEEN_SHIFTS', treatment: 'INFO_CASH_OUT', amount: 600 },
      { category: 'CLOSING_WITHDRAWAL', source: 'DRAWER', treatment: 'INFO_CASH_OUT', amount: 800 },
    ]);
  });

  it('resultado sin costos: ventas y reembolsos, el mismo bloque de información, sin aviso de estimados', async () => {
    const report = await balance(PERIOD);
    expect(report.resultWithoutCosts.lines).toEqual([
      { kind: 'NET_SALES', amount: 8250 },
      { kind: 'REFUNDS', amount: -550 },
    ]);
    expect(report.resultWithoutCosts.total).toBe(7700);
    expect(report.resultWithoutCosts.hasEstimatedCosts).toBe(false);
    expect(report.resultWithoutCosts.info).toEqual(report.resultWithCosts.info);
  });
});

describe('balance por sucursal', () => {
  it('Centro: los cobros de sus turnos (también el de una orden de Norte cobrada acá) y los sin turno de sus órdenes', async () => {
    const report = await balance({ ...PERIOD, branchId: centroId });
    expect(report.flow.collected.map((line) => [line.group, line.method, line.amount, line.count])).toEqual([
      ['REGISTER', 'CASH', 2560, 4],
      ['NO_REGISTER', 'CASH', 401, 2],
    ]);
    expect(report.flow.refunds.map((line) => [line.medium, line.amount])).toEqual([
      ['DRAWER', 605],
      ['OUTSIDE', 50],
      ['MERCADOPAGO', 100],
    ]);
    expect(report.flow.movements.some((line) => line.category === 'OTHER_EXPENSE')).toBe(false);
    expect(report.flow.differences.map((line) => line.registerName)).toEqual(['Caja 1', 'Caja 2']);
    // A whole-store expense belongs to no branch
    expect(report.flow.storeExpenses).toEqual([]);
  });

  it('Centro: el resultado es el de sus órdenes (la de Norte cobrada en Centro no), sin costos estimados', async () => {
    const report = await balance({ ...PERIOD, branchId: centroId });
    // 1.210 + 500 + 400 + 150 = 2.260, tax 210
    expect(report.resultWithCosts.lines.slice(0, 3)).toEqual([
      { kind: 'NET_SALES', amount: 2050 },
      { kind: 'REFUNDS', amount: -550 },
      { kind: 'COST_OF_GOODS', amount: -300 },
    ]);
    expect(report.resultWithCosts.hasEstimatedCosts).toBe(false);
    expect(report.resultWithCosts.lines.some((line) => line.kind === 'EXPENSE' && line.source === 'OUTSIDE')).toBe(false);
  });

  it('Norte: su turno, sus cobros online, su gasto fuera de caja y sus órdenes (con la cobrada en Centro)', async () => {
    const report = await balance({ ...PERIOD, branchId: norteId });
    expect(report.flow.collected.map((line) => [line.group, line.method, line.amount])).toEqual([
      ['REGISTER', 'MERCADOPAGO', 3000],
      ['ONLINE', 'MERCADOPAGO', 2500],
    ]);
    expect(report.flow.refunds).toEqual([]);
    expect(report.flow.storeExpenses).toEqual([{ category: 'OTHER_EXPENSE', amount: 200, count: 1 }]);
    // 3.000 + 2.500 + 700
    expect(report.resultWithCosts.lines[0]).toEqual({ kind: 'NET_SALES', amount: 6200 });
    expect(report.resultWithCosts.hasEstimatedCosts).toBe(true);
  });

  it('una sucursal de otra tienda como filtro: nada', async () => {
    const report = await balance({ ...PERIOD, branchId: otherBranchId });
    expect(report.isEmpty).toBe(true);
    expect(report.flow.collectedTotal).toBe(0);
    expect(report.resultWithCosts.lines[0]).toEqual({ kind: 'NET_SALES', amount: 0 });
  });
});

describe('balance por caja y por cajero', () => {
  it('Caja 1: sus cobros (turno cerrado y abierto), su devolución, sus movimientos y su fila de diferencias; sin gastos fuera de caja', async () => {
    const report = await balance({ ...PERIOD, registerId: c1 });
    expect(report.hasCashScope).toBe(true);
    expect(report.flow.collected.map((line) => [line.group, line.method, line.amount, line.count])).toEqual([['REGISTER', 'CASH', 2060, 3]]);
    expect(report.flow.refunds).toEqual([{ medium: 'DRAWER', amount: 605, count: 1 }]);
    expect(report.flow.movements.map((line) => line.category)).toEqual(['CHANGE_FUND', 'SUPPLIER_PAYMENT', 'STORE_EXPENSE', 'CLOSING_WITHDRAWAL']);
    expect(report.flow.differences.map((line) => line.registerName)).toEqual(['Caja 1']);
    expect(report.flow.storeExpenses).toEqual([]);
  });

  it('el filtro de caja no cambia el resultado (sigue siendo el de la tienda)', async () => {
    const all = await balance(PERIOD);
    const byRegister = await balance({ ...PERIOD, registerId: c1 });
    expect(byRegister.resultWithCosts).toEqual(all.resultWithCosts);
    expect(byRegister.resultWithoutCosts).toEqual(all.resultWithoutCosts);
  });

  it('cajero Beto: el cobro de su turno, sus movimientos (no el "Retirar efectivo", que no es de nadie) y su fila', async () => {
    const report = await balance({ ...PERIOD, cashierUserId: userIds.beto });
    expect(report.flow.collected.map((line) => [line.group, line.amount])).toEqual([['REGISTER', 500]]);
    expect(report.flow.movements.map((line) => [line.category, line.betweenShifts])).toEqual([['SALARY_ADVANCE', false]]);
    expect(report.flow.differences.map((line) => line.cashierName)).toEqual(['cashbalancebeto']);
    expect(report.flow.refunds).toEqual([]);
  });

  it('una caja de otra tienda como filtro: nada del flujo', async () => {
    const report = await balance({ ...PERIOD, registerId: 'not-a-register-of-this-store' });
    expect(report.flow.collectedTotal).toBe(0);
    expect(report.flow.movements).toEqual([]);
    expect(report.flow.differences).toEqual([]);
  });
});

describe('balance: bordes del período', () => {
  it('un solo día (el 11): el cobro sin caja, el retiro entre turnos; el turno cerrado 23:30 del 10 no es del 11', async () => {
    const report = await balance({ from: '2026-11-11' });
    expect(report.filters).toMatchObject({ from: '2026-11-11', to: '2026-11-11' });
    expect(report.flow.collectedByDay).toEqual([{ day: '2026-11-11', register: 0, noRegister: 401, online: 0, total: 401 }]);
    expect(report.flow.differences).toEqual([]);
    expect(report.flow.movements.map((line) => line.category)).toEqual(['OWNER_WITHDRAWAL']);
  });

  it('el 9 solo trae el pago de 23:59:59 ART y el turno cerrado ese día', async () => {
    const report = await balance({ from: '2026-11-09', to: '2026-11-09' });
    expect(report.flow.collectedTotal).toBe(80);
    expect(report.flow.differences.map((line) => [line.day, line.registerName, line.closingDifference])).toEqual([['2026-11-09', 'Caja 2', -50]]);
  });

  it('el 13 trae el pago de las 00:00 ART, el gasto de las 00:00 ART y el turno de ese día', async () => {
    const report = await balance({ from: '2026-11-13', to: '2026-11-13' });
    expect(report.flow.collectedTotal).toBe(90);
    expect(report.flow.storeExpensesTotal).toBe(4000);
    expect(report.flow.differences.map((line) => line.day)).toEqual(['2026-11-13']);
  });

  it('un período sin nada: vacío', async () => {
    const report = await balance({ from: '2026-10-01', to: '2026-10-07' });
    expect(report.isEmpty).toBe(true);
  });

  it('la otra tienda solo ve lo suyo', async () => {
    const report = await balance(PERIOD, () => otherStoreId);
    expect(report.flow.collectedTotal).toBe(5555);
    expect(report.flow.differences).toEqual([]);
    expect(report.resultWithCosts.lines[0]).toEqual({ kind: 'NET_SALES', amount: 5555 });
  });
});

describe('getCashierNamesData y el historial de la etapa 13 (regresión de la revisión 1, hallazgo 6)', () => {
  it('nombre visible, o el usuario sin él; anonimizado null; ids repetidos una vez; un id sin usuario no está', async () => {
    const names = await getCashierNamesData([userIds.ana, userIds.ana, userIds.beto, userIds.gone, 'no-user']);
    expect(names.size).toBe(3);
    expect(names.get(userIds.ana)).toBe('Ana');
    expect(names.get(userIds.beto)).toBe('cashbalancebeto');
    expect(names.get(userIds.gone)).toBeNull();
    expect(names.has('no-user')).toBe(false);
  });

  it('sin ids: un mapa vacío', async () => {
    expect((await getCashierNamesData([])).size).toBe(0);
  });

  it('el historial sigue poniendo el nombre de cada cajero (anonimizado: null)', async () => {
    const history = await listCashShiftsData({ storeId, search: null, searchCashierUserIds: [], branchId: null, registerId: null, cashierUserId: null, closedFrom: null, closedTo: null, skip: 0, take: 50 });
    const byId = new Map(history.rows.map((row) => [row.id, row.cashierName]));
    expect(byId.get(shifts.sA)).toBe('Ana');
    expect(byId.get(shifts.sB)).toBe('cashbalancebeto');
    expect(byId.get(shifts.sC)).toBeNull();
    expect(history.total).toBe(5);
  });

  it('el filtro de cajeros del historial: cada persona una vez, ordenadas por nombre, la anonimizada sin nombre primero', async () => {
    expect(await listCashShiftCashiersData(storeId)).toEqual([
      { userId: userIds.gone, name: null },
      { userId: userIds.ana, name: 'Ana' },
      { userId: userIds.beto, name: 'cashbalancebeto' },
    ]);
  });

  it('una tienda sin turnos: lista vacía', async () => {
    expect(await listCashShiftCashiersData(otherStoreId)).toEqual([]);
  });
});
