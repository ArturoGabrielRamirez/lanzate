/**
 * "Últimas ventas" del POS por turno y ticket de cierre — contra la base de
 * pruebas (spec §6.1, §6.3, S1, S12, requisitos §13.4; tasks.md etapa 12)
 *
 * Alcance (`getPosOrdersScopeData` + `getLastOrdersForDrawerData` /
 * `getLastOrdersByStoreData`, las funciones reales que llaman las acciones):
 * - con turno abierto: las órdenes con un pago de ese turno, o creadas por el
 *   cajero desde la apertura (también una sin pagar); no las de otro cajero,
 *   de otra tienda, ni las del cajero de antes de la apertura. Un turno que
 *   abrió ayer sigue mostrando sus ventas de ayer (sin corte de día);
 * - sin turno: todas las sucursales desde la medianoche argentina; una de las
 *   23:30 del día anterior (hora argentina) no aparece en el cajón. El widget
 *   sigue sin corte de día, como antes;
 * - "Sin cajas" con un turno viejo abierto en la tabla: toda la tienda;
 * - tienda fuera de la bandera: toda la tienda.
 *
 * Ticket (`getCashShiftReceiptData`): lee lo que congeló el cierre
 * (`CashShiftMethodTotal` y las columnas del turno) sin recalcular; deja afuera
 * los movimientos anulados y el retiro de cierre; trae los pagos pendientes de
 * esa caja (no los pagados, cancelados ni los de otra caja); `null` para un
 * turno de otra tienda.
 *
 * Crea y borra filas reales: corre solo con `bun run test:db`
 * (agent-os/test-database.md). Una tienda de la bandera
 * (`CASH_REGISTERS_PREVIEW_STORE_IDS[0]`) y otra fuera de ella, del mismo
 * dueño; todo se limpia filtrando por las tiendas de ese dueño. Las filas se
 * insertan directo con `prisma` (como `cash-shift-close.dbtest.ts`): lo que se
 * prueba es la lectura.
 */

import { AccountType, type CashRegisterMode, type OrderPaymentMethod, type Prisma } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { getCashShiftReceiptData } from '@/features/cash-registers/data/get-cash-shift-receipt.data';
import { getPosOrdersScopeData } from '@/features/cash-registers/data/get-pos-orders-scope.data';
import { getLastOrdersByStoreData } from '@/features/sales/data/get-last-orders-by-store.data';
import { getLastOrdersForDrawerData } from '@/features/sales/data/get-last-orders-for-drawer.data';
import { startOfArgentineToday } from '@/features/sales/utils/build-pos-orders-where';
import { prisma } from '@/lib/prisma';

setDefaultTimeout(60000);

const OWNER_EMAIL = 'drawer-scope-owner@test.com';
const EMPLOYEE_EMAILS = {
  cashier: 'drawer-scope-cashier@test.com',
  other: 'drawer-scope-other@test.com',
  supervisor: 'drawer-scope-supervisor@test.com',
} as const;
type EmployeeKey = keyof typeof EMPLOYEE_EMAILS;

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const OUTSIDE_SUBDOMAIN = 'drawer-scope-outside-test-store';

const HOUR = 3600_000;
const MINUTE = 60_000;

let ownerId: string;
const userIds = {} as Record<EmployeeKey, string>;
let mainBranchId: string;
let secondBranchId: string;
let register1Id: string;
let register2Id: string;
let register3Id: string;
let outsideStoreId: string;
let outsideBranchId: string;
let outsideRegisterId: string;
let saleNumber = 1;

/**
 * Each block seeds its rows from its first test, not from a nested
 * `beforeAll`: with bun 1.2.2 the nested `beforeAll` hooks of this file ran
 * before the tests of the earlier blocks (every block saw the last block's
 * rows). Tests run in order, so a lazy seed per block keeps the blocks apart.
 */
function once(run: () => Promise<void>): () => Promise<void> {
  let pending: Promise<void> | null = null;
  return () => (pending ??= run());
}

/** Only this owner's stores: never a filter that could be undefined. */
const ownStores = { store: { owner: { email: OWNER_EMAIL } } } as const;

async function cleanup() {
  await prisma.orderPayment.deleteMany({ where: { order: ownStores } });
  await prisma.order.deleteMany({ where: ownStores });
  await prisma.cashMovement.deleteMany({ where: ownStores });
  await prisma.cashSupplierPayment.deleteMany({ where: ownStores });
  await prisma.cashShift.deleteMany({ where: ownStores });
  await prisma.cashRegister.deleteMany({ where: ownStores });
  await prisma.storeCashSettings.deleteMany({ where: ownStores });
  await prisma.storeEmployee.deleteMany({ where: ownStores });
  await prisma.branch.deleteMany({ where: ownStores });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, ...Object.values(EMPLOYEE_EMAILS)] } } });
}

/** Between blocks: no orders, shifts, movements or supplier payments left in this owner's stores. */
async function resetSales() {
  await prisma.orderPayment.deleteMany({ where: { order: ownStores } });
  await prisma.order.deleteMany({ where: ownStores });
  await prisma.cashMovement.deleteMany({ where: ownStores });
  await prisma.cashSupplierPayment.deleteMany({ where: ownStores });
  await prisma.cashShift.deleteMany({ where: ownStores });
}

async function setMode(mode: CashRegisterMode) {
  await prisma.storeCashSettings.upsert({
    where: { storeId: STORE_ID },
    create: { storeId: STORE_ID, mode, closeTolerance: 0, blindClose: true },
    update: { mode },
  });
}

async function createShift(input: {
  registerId: string;
  branchId: string;
  userId: string;
  openedAt: Date;
  storeId?: string;
  closed?: Partial<Prisma.CashShiftUncheckedCreateInput>;
}) {
  const shift = await prisma.cashShift.create({
    data: {
      storeId: input.storeId ?? STORE_ID,
      branchId: input.branchId,
      registerId: input.registerId,
      openedByUserId: input.userId,
      openedAt: input.openedAt,
      openingExpectedCash: 0,
      openingCountedCash: 0,
      status: input.closed ? 'CLOSED' : 'OPEN',
      ...(input.closed ?? {}),
    },
  });
  return shift.id;
}

async function createOrder(input: {
  createdAt: Date;
  createdByUserId: string | null;
  branchId?: string;
  storeId?: string;
  payments?: Array<{ cashShiftId: string | null; method?: OrderPaymentMethod; amount?: number }>;
}) {
  const order = await prisma.order.create({
    data: {
      storeId: input.storeId ?? STORE_ID,
      branchId: input.branchId ?? mainBranchId,
      channel: 'POS',
      saleNumber: saleNumber++,
      subtotal: 1000,
      total: 1000,
      createdByUserId: input.createdByUserId,
      createdAt: input.createdAt,
    },
  });
  for (const payment of input.payments ?? []) {
    await prisma.orderPayment.create({
      data: {
        orderId: order.id,
        method: payment.method ?? 'CASH',
        status: 'CAPTURED',
        amount: payment.amount ?? 1000,
        cashShiftId: payment.cashShiftId,
        paidAt: input.createdAt,
      },
    });
  }
  return order.id;
}

async function drawerIdsFor(userId: string, storeId = STORE_ID) {
  const scope = await getPosOrdersScopeData(storeId, userId);
  const rows = await getLastOrdersForDrawerData(storeId, scope);
  return { scope, ids: rows.map((row) => row.id), rows };
}

async function widgetIdsFor(userId: string, storeId = STORE_ID) {
  const scope = await getPosOrdersScopeData(storeId, userId);
  const rows = await getLastOrdersByStoreData(storeId, scope);
  return rows.map((row) => row.id);
}

beforeAll(async () => {
  await cleanup();

  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'drawerscopeowner', supabaseId: 'drawer-scope-owner' } });
  ownerId = owner.id;
  await prisma.subscription.create({ data: { userId: ownerId, accountType: AccountType.ENTERPRISE } });

  await prisma.store.create({ data: { id: STORE_ID, name: 'Drawer Scope Store', subdomain: 'drawer-scope-test-store', ownerId } });
  mainBranchId = (await prisma.branch.create({ data: { name: 'Centro', storeId: STORE_ID, isMain: true } })).id;
  secondBranchId = (await prisma.branch.create({ data: { name: 'Norte', storeId: STORE_ID } })).id;
  register1Id = (await prisma.cashRegister.create({ data: { storeId: STORE_ID, branchId: mainBranchId, name: 'Caja 1' } })).id;
  register2Id = (await prisma.cashRegister.create({ data: { storeId: STORE_ID, branchId: secondBranchId, name: 'Caja 2' } })).id;
  register3Id = (await prisma.cashRegister.create({ data: { storeId: STORE_ID, branchId: mainBranchId, name: 'Caja 3' } })).id;
  await setMode('OPTIONAL');

  for (const key of Object.keys(EMPLOYEE_EMAILS) as EmployeeKey[]) {
    const user = await prisma.user.create({
      data: { email: EMPLOYEE_EMAILS[key], username: `drawerscope${key}`, supabaseId: `drawer-scope-${key}`, displayName: `Persona ${key}` },
    });
    userIds[key] = user.id;
  }
  await prisma.storeEmployee.createMany({
    data: [
      { storeId: STORE_ID, userId: userIds.cashier, role: 'EMPLOYEE', can_operate_cash_register: true, can_create_orders: true },
      { storeId: STORE_ID, userId: userIds.other, role: 'EMPLOYEE', can_operate_cash_register: true, can_create_orders: true },
      { storeId: STORE_ID, userId: userIds.supervisor, role: 'EMPLOYEE', can_operate_cash_register: true, can_supervise_cash_registers: true },
    ],
  });

  // A second store of the same owner, outside the release flag
  const outside = await prisma.store.create({ data: { name: 'Drawer Scope Outside', subdomain: OUTSIDE_SUBDOMAIN, ownerId } });
  outsideStoreId = outside.id;
  outsideBranchId = (await prisma.branch.create({ data: { name: 'Única', storeId: outsideStoreId, isMain: true } })).id;
  outsideRegisterId = (await prisma.cashRegister.create({ data: { storeId: outsideStoreId, branchId: outsideBranchId, name: 'Caja 1' } })).id;
  await prisma.storeEmployee.create({
    data: { storeId: outsideStoreId, userId: userIds.cashier, role: 'EMPLOYEE', can_operate_cash_register: true, can_create_orders: true },
  });
});

afterAll(async () => {
  await cleanup();
});

describe('con turno abierto: solo las ventas del turno', () => {
  const ids = {} as Record<string, string>;
  let cashierShiftId: string;
  let otherShiftId: string;

  const seed = once(async () => {
    await resetSales();
    await setMode('OPTIONAL');
    const now = Date.now();
    cashierShiftId = await createShift({ registerId: register1Id, branchId: mainBranchId, userId: userIds.cashier, openedAt: new Date(now - 2 * HOUR) });
    otherShiftId = await createShift({ registerId: register2Id, branchId: secondBranchId, userId: userIds.other, openedAt: new Date(now - 2 * HOUR) });

    // The cashier's paid sale, in their shift
    ids.paidInShift = await createOrder({ createdAt: new Date(now - HOUR), createdByUserId: userIds.cashier, payments: [{ cashShiftId: cashierShiftId }] });
    // The cashier's unpaid sale since the opening: no payment, still theirs
    ids.unpaidSinceOpening = await createOrder({ createdAt: new Date(now - 30 * MINUTE), createdByUserId: userIds.cashier });
    // Another cashier's order paid at this drawer (a later payment in this shift)
    ids.otherPaidHere = await createOrder({
      createdAt: new Date(now - 20 * MINUTE),
      createdByUserId: userIds.other,
      branchId: secondBranchId,
      payments: [{ cashShiftId: cashierShiftId }],
    });
    // Another cashier's sale in their own shift
    ids.otherSale = await createOrder({
      createdAt: new Date(now - 10 * MINUTE),
      createdByUserId: userIds.other,
      branchId: secondBranchId,
      payments: [{ cashShiftId: otherShiftId }],
    });
    // The cashier's sale from before the opening (paid without a shift)
    ids.beforeOpening = await createOrder({ createdAt: new Date(now - 3 * HOUR), createdByUserId: userIds.cashier, payments: [{ cashShiftId: null }] });
    // The cashier's sale in another store, now
    ids.otherStore = await createOrder({
      createdAt: new Date(now - 5 * MINUTE),
      createdByUserId: userIds.cashier,
      storeId: outsideStoreId,
      branchId: outsideBranchId,
      payments: [{ cashShiftId: null }],
    });
  });

  it('el alcance es el turno propio del cajero', async () => {
    await seed();
    const scope = await getPosOrdersScopeData(STORE_ID, userIds.cashier);
    expect(scope).toMatchObject({ kind: 'shift', shiftId: cashierShiftId, cashierUserId: userIds.cashier });
  });

  it('el cajón muestra las órdenes con pago del turno y las creadas por el cajero desde la apertura', async () => {
    await seed();
    const { ids: drawer } = await drawerIdsFor(userIds.cashier);
    expect([...drawer].sort()).toEqual([ids.paidInShift, ids.unpaidSinceOpening, ids.otherPaidHere].sort());
  });

  it('no aparecen las de otro cajero, las de otra tienda ni las del cajero de antes de la apertura', async () => {
    await seed();
    const { ids: drawer } = await drawerIdsFor(userIds.cashier);
    expect(drawer).not.toContain(ids.otherSale);
    expect(drawer).not.toContain(ids.otherStore);
    expect(drawer).not.toContain(ids.beforeOpening);
  });

  it('el widget usa el mismo alcance', async () => {
    await seed();
    const widget = await widgetIdsFor(userIds.cashier);
    expect([...widget].sort()).toEqual([ids.paidInShift, ids.unpaidSinceOpening, ids.otherPaidHere].sort());
  });

  it('el otro cajero ve las suyas: su venta y la que creó y se cobró en el turno ajeno', async () => {
    await seed();
    const { ids: drawer } = await drawerIdsFor(userIds.other);
    expect([...drawer].sort()).toEqual([ids.otherSale, ids.otherPaidHere].sort());
  });

  it('el dueño, sin turno propio, ve toda la tienda de hoy', async () => {
    await seed();
    const { scope, ids: drawer, rows } = await drawerIdsFor(ownerId);
    expect(scope).toEqual({ kind: 'store' });
    expect(drawer).not.toContain(ids.otherStore);
    // Every order of today in the store, from both branches
    const todayStart = startOfArgentineToday();
    expect(rows.every((row) => new Date(row.createdAt) >= todayStart)).toBe(true);
  });
});

describe('turno abierto ayer: sus ventas siguen apareciendo (sin corte de día)', () => {
  let yesterdaySaleId: string;

  const seed = once(async () => {
    await resetSales();
    await setMode('OPTIONAL');
    const midnight = startOfArgentineToday().getTime();
    const shiftId = await createShift({ registerId: register1Id, branchId: mainBranchId, userId: userIds.cashier, openedAt: new Date(midnight - 2 * HOUR) });
    yesterdaySaleId = await createOrder({ createdAt: new Date(midnight - HOUR), createdByUserId: userIds.cashier, payments: [{ cashShiftId: shiftId }] });
  });

  it('el cajón trae la venta de anoche del turno', async () => {
    await seed();
    const { ids } = await drawerIdsFor(userIds.cashier);
    expect(ids).toEqual([yesterdaySaleId]);
  });
});

describe('sin turno: toda la tienda desde la medianoche argentina', () => {
  const ids = {} as Record<string, string>;

  const seed = once(async () => {
    await resetSales();
    await setMode('OPTIONAL');
    const midnight = startOfArgentineToday().getTime();
    ids.mainToday = await createOrder({ createdAt: new Date(midnight + MINUTE), createdByUserId: userIds.other, branchId: mainBranchId });
    ids.secondToday = await createOrder({ createdAt: new Date(midnight + 2 * MINUTE), createdByUserId: userIds.supervisor, branchId: secondBranchId });
    // 23:30 of the day before, Argentine time (02:30 UTC of today)
    ids.yesterday2330 = await createOrder({ createdAt: new Date(midnight - 30 * MINUTE), createdByUserId: userIds.other, branchId: mainBranchId });
    ids.otherStore = await createOrder({ createdAt: new Date(midnight + MINUTE), createdByUserId: userIds.cashier, storeId: outsideStoreId, branchId: outsideBranchId });
  });

  it('el alcance es la tienda', async () => {
    await seed();
    expect(await getPosOrdersScopeData(STORE_ID, userIds.cashier)).toEqual({ kind: 'store' });
  });

  it('el cajón muestra las ventas de las dos sucursales de hoy', async () => {
    await seed();
    const { ids: drawer } = await drawerIdsFor(userIds.cashier);
    expect(drawer).toContain(ids.mainToday);
    expect(drawer).toContain(ids.secondToday);
  });

  it('una venta de las 23:30 del día anterior (hora argentina) no aparece en el cajón, ni una de otra tienda', async () => {
    await seed();
    const { ids: drawer } = await drawerIdsFor(userIds.cashier);
    expect(drawer).not.toContain(ids.yesterday2330);
    expect(drawer).not.toContain(ids.otherStore);
    expect([...drawer].sort()).toEqual([ids.mainToday, ids.secondToday].sort());
  });

  it('el widget sigue sin corte de día, como antes: también trae la de anoche', async () => {
    await seed();
    const widget = await widgetIdsFor(userIds.cashier);
    expect(widget).toEqual([ids.secondToday, ids.mainToday, ids.yesterday2330]);
  });

  it('la tienda fuera de la bandera: toda la tienda, aunque el cajero tenga un turno abierto ahí', async () => {
    await seed();
    await createShift({
      storeId: outsideStoreId,
      registerId: outsideRegisterId,
      branchId: outsideBranchId,
      userId: userIds.cashier,
      openedAt: new Date(Date.now() - HOUR),
    });
    const { scope, ids: drawer } = await drawerIdsFor(userIds.cashier, outsideStoreId);
    expect(scope).toEqual({ kind: 'store' });
    expect(drawer).toEqual([ids.otherStore]);
  });
});

describe('"Sin cajas" con un turno viejo abierto: toda la tienda', () => {
  const ids = {} as Record<string, string>;

  const seed = once(async () => {
    await resetSales();
    await setMode('DISABLED');
    const midnight = startOfArgentineToday().getTime();
    // Left open from when the store had registers
    await createShift({ registerId: register1Id, branchId: mainBranchId, userId: userIds.cashier, openedAt: new Date(midnight - 72 * HOUR) });
    ids.cashierToday = await createOrder({ createdAt: new Date(midnight + MINUTE), createdByUserId: userIds.cashier });
    ids.otherToday = await createOrder({ createdAt: new Date(midnight + 2 * MINUTE), createdByUserId: userIds.other, branchId: secondBranchId });
  });

  it('el alcance es la tienda y el cajón trae las ventas de hoy de todos', async () => {
    await seed();
    const { scope, ids: drawer } = await drawerIdsFor(userIds.cashier);
    expect(scope).toEqual({ kind: 'store' });
    expect([...drawer].sort()).toEqual([ids.cashierToday, ids.otherToday].sort());
  });
});

describe('getCashShiftReceiptData: lo que congeló el cierre', () => {
  let closedShiftId: string;
  let openShiftId: string;
  const closedAt = new Date(Date.now() - 10 * MINUTE);
  const openedAt = new Date(Date.now() - 5 * HOUR);

  const seed = once(async () => {
    await resetSales();
    await setMode('OPTIONAL');

    closedShiftId = await createShift({
      registerId: register1Id,
      branchId: mainBranchId,
      userId: userIds.cashier,
      openedAt,
      closed: {
        closedAt,
        closedByUserId: userIds.supervisor,
        closeKind: 'COUNTED',
        openingCountedCash: 5000,
        closingExpectedCash: 15300,
        closingCountedCash: 15100,
        closingDifference: -200,
        closingDifferenceReason: 'Faltó cambio',
        closingWithdrawal: 10000,
        leftInRegister: 5100,
      },
    });
    // Frozen totals that do NOT match the shift's payments below: the ticket must print these
    await prisma.cashShiftMethodTotal.createMany({
      data: [
        { shiftId: closedShiftId, method: 'MERCADOPAGO', mpVerified: true, collected: 8000, refunded: 0, expected: 8000, declared: null },
        { shiftId: closedShiftId, method: 'CASH', collected: 12000, refunded: 700, movementsNet: -1000, expected: 15300, declared: 15100 },
      ],
    });
    await createOrder({ createdAt: new Date(openedAt.getTime() + HOUR), createdByUserId: userIds.cashier, payments: [{ cashShiftId: closedShiftId, amount: 99999 }] });

    const movement = (data: Partial<Prisma.CashMovementUncheckedCreateInput>) => ({
      storeId: STORE_ID,
      registerId: register1Id,
      shiftId: closedShiftId,
      reason: 'test',
      createdByUserId: userIds.cashier,
      type: 'EXPENSE' as const,
      category: 'STORE_EXPENSE' as const,
      amount: 100,
      ...data,
    });
    await prisma.cashMovement.createMany({
      data: [
        movement({ type: 'INCOME', category: 'CHANGE_FUND', amount: 1000 }),
        movement({ category: 'SUPPLIER_PAYMENT', amount: 300, supplierName: 'Arcor' }),
        movement({ category: 'SUPPLIER_PAYMENT', amount: 200, supplierName: 'Arcor' }),
        movement({ category: 'STORE_EXPENSE', amount: 5000, voidedAt: new Date(), voidedByUserId: userIds.supervisor, voidReason: 'mal cargado' }),
        movement({ category: 'CLOSING_WITHDRAWAL', amount: 10000 }),
      ],
    });

    await prisma.cashSupplierPayment.createMany({
      data: [
        { storeId: STORE_ID, registerId: register1Id, supplierName: 'Arcor', assignedAmount: 90000, createdByUserId: ownerId },
        { storeId: STORE_ID, registerId: register1Id, supplierName: 'Pagado', assignedAmount: 1000, status: 'PAID', createdByUserId: ownerId },
        { storeId: STORE_ID, registerId: register1Id, supplierName: 'Cancelado', assignedAmount: 2000, status: 'CANCELLED', createdByUserId: ownerId },
        { storeId: STORE_ID, registerId: register2Id, supplierName: 'Otra caja', assignedAmount: 3000, createdByUserId: ownerId },
      ],
    });

    openShiftId = await createShift({ registerId: register3Id, branchId: mainBranchId, userId: userIds.other, openedAt: new Date(Date.now() - HOUR) });
  });

  it('trae caja, sucursal, cajero, quién cerró, horas y el efectivo inicial', async () => {
    await seed();
    const receipt = await getCashShiftReceiptData(closedShiftId, STORE_ID);

    expect(receipt).toMatchObject({
      shiftId: closedShiftId,
      openedByUserId: userIds.cashier,
      closedByUserId: userIds.supervisor,
      registerName: 'Caja 1',
      branchName: 'Centro',
      cashierName: 'Persona cashier',
      closedByName: 'Persona supervisor',
      closeKind: 'COUNTED',
      openingCountedCash: 5000,
    });
    expect(receipt?.openedAt.getTime()).toBe(openedAt.getTime());
    expect(receipt?.closedAt?.getTime()).toBe(closedAt.getTime());
  });

  it('los métodos salen de CashShiftMethodTotal, sin recalcular, con el efectivo primero', async () => {
    await seed();
    const receipt = await getCashShiftReceiptData(closedShiftId, STORE_ID);

    expect(receipt?.methods).toEqual([
      { method: 'CASH', customKey: null, methodLabel: null, mpVerified: false, collected: 12000, refunded: 700, expected: 15300, declared: 15100 },
      { method: 'MERCADOPAGO', customKey: null, methodLabel: null, mpVerified: true, collected: 8000, refunded: 0, expected: 8000, declared: null },
    ]);
    expect(receipt?.cashRefunded).toBe(700);
  });

  it('el cierre: esperado, contado, diferencia, motivo, retiro y lo que quedó', async () => {
    await seed();
    const receipt = await getCashShiftReceiptData(closedShiftId, STORE_ID);

    expect(receipt).toMatchObject({
      closingExpectedCash: 15300,
      closingCountedCash: 15100,
      closingDifference: -200,
      closingDifferenceReason: 'Faltó cambio',
      closingWithdrawal: 10000,
      leftInRegister: 5100,
    });
  });

  it('movimientos por tipo y categoría, sin los anulados ni el retiro de cierre', async () => {
    await seed();
    const receipt = await getCashShiftReceiptData(closedShiftId, STORE_ID);

    expect(receipt?.movements).toEqual([
      { type: 'INCOME', category: 'CHANGE_FUND', count: 1, total: 1000 },
      { type: 'EXPENSE', category: 'SUPPLIER_PAYMENT', count: 2, total: 500 },
    ]);
  });

  it('los pagos pendientes de esa caja, no los pagados, cancelados ni los de otra caja', async () => {
    await seed();
    const receipt = await getCashShiftReceiptData(closedShiftId, STORE_ID);

    expect(receipt?.pendingSupplierPayments.map((payment) => [payment.supplierName, payment.assignedAmount])).toEqual([['Arcor', 90000]]);
  });

  it('un turno de otra tienda: null', async () => {
    await seed();
    expect(await getCashShiftReceiptData(closedShiftId, outsideStoreId)).toBeNull();
  });

  it('un turno abierto: closedAt null (la página responde notFound)', async () => {
    await seed();
    const receipt = await getCashShiftReceiptData(openShiftId, STORE_ID);
    expect(receipt?.closedAt).toBeNull();
  });

  it('una persona anonimizada sale sin nombre', async () => {
    await seed();
    await prisma.user.update({ where: { id: userIds.supervisor }, data: { isAnonymized: true } });
    try {
      const receipt = await getCashShiftReceiptData(closedShiftId, STORE_ID);
      expect(receipt?.closedByName).toBeNull();
      expect(receipt?.cashierName).toBe('Persona cashier');
    } finally {
      await prisma.user.update({ where: { id: userIds.supervisor }, data: { isAnonymized: false } });
    }
  });
});
