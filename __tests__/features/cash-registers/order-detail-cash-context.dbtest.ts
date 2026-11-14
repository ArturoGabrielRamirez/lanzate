/**
 * getOrderDetailCashContextData — contra la base de pruebas (spec §6.2;
 * tasks.md etapa 11)
 *
 * - Con la bandera y "Opcional": el modo, el turno abierto propio del que mira
 *   (no el de otro) y el turno de cada pago de la orden, con caja, cajero,
 *   estado y si es del que mira.
 * - Un pago que apunta a un turno de **otra tienda** no aparece en
 *   `paymentShifts` (el filtro por `storeId`).
 * - Cajero anonimizado: sin nombre.
 * - "Sin cajas" con la bandera: no busca el turno abierto (null aunque el que
 *   mira tenga uno) y sigue leyendo los turnos de los pagos (R6).
 * - Tienda fuera de la bandera (aunque su fila diga "Obligatorio"): "Sin cajas"
 *   y sin turno abierto.
 * - Una orden de otra tienda pedida con este `storeId`: nada.
 *
 * El "cero consultas" fuera de la bandera está en
 * `__tests__/features/sales/order-detail-cash-context.data.test.ts` (prisma
 * falso que anota las consultas).
 *
 * Crea y borra filas reales: corre solo con `bun run test:db`
 * (agent-os/test-database.md). Dos tiendas del mismo dueño: la de vista previa
 * (id fijo de la bandera) y una común; todo se limpia filtrando por dueño.
 */

import { AccountType } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { getOrderDetailCashContextData } from '@/features/sales/data/get-order-detail.data';
import { prisma } from '@/lib/prisma';

import type { CashRegisterMode } from '@prisma/client';

setDefaultTimeout(60000);

const OWNER_EMAIL = 'order-detail-cash-owner@test.com';
const USER_EMAILS = {
  ana: 'order-detail-cash-ana@test.com',
  viewer: 'order-detail-cash-viewer@test.com',
  gone: 'order-detail-cash-gone@test.com',
} as const;
type UserKey = keyof typeof USER_EMAILS;

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];

let ownerId: string;
const userIds = {} as Record<UserKey, string>;
let branchId: string;
let outsideStoreId: string;
let outsideBranchId: string;

let closedShiftId: string; // Ana's, closed, this store
let viewerOpenShiftId: string; // the viewer's, open, this store
let goneShiftId: string; // anonymized cashier, closed, this store
let foreignShiftId: string; // another store
let outsideViewerShiftId: string; // the viewer's, open, the store outside the flag

let orderId: string;
let outsideOrderId: string;
let saleNumber = 1;

const OPENED_AT = new Date('2026-11-10T12:12:00.000Z');

async function cleanup() {
  const storeWhere = { store: { owner: { email: OWNER_EMAIL } } };
  await prisma.orderPayment.deleteMany({ where: { order: storeWhere } });
  await prisma.order.deleteMany({ where: storeWhere });
  await prisma.cashShift.deleteMany({ where: storeWhere });
  await prisma.cashRegister.deleteMany({ where: storeWhere });
  await prisma.storeCashSettings.deleteMany({ where: storeWhere });
  await prisma.branch.deleteMany({ where: storeWhere });
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } });
  await prisma.subscription.deleteMany({ where: { user: { email: OWNER_EMAIL } } });
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, ...Object.values(USER_EMAILS)] } } });
}

async function setMode(mode: CashRegisterMode) {
  await prisma.storeCashSettings.update({ where: { storeId: STORE_ID }, data: { mode } });
}

async function shift(input: { storeId: string; branchId: string; registerId: string; userId: string; status: 'OPEN' | 'CLOSED' }) {
  const row = await prisma.cashShift.create({
    data: {
      storeId: input.storeId,
      branchId: input.branchId,
      registerId: input.registerId,
      openedByUserId: input.userId,
      status: input.status,
      openedAt: OPENED_AT,
      openingExpectedCash: 0,
      openingCountedCash: 0,
      ...(input.status === 'CLOSED' ? { closedAt: new Date(), closedByUserId: input.userId, closeKind: 'COUNTED' as const, closingExpectedCash: 0, closingCountedCash: 0, closingDifference: 0 } : {}),
    },
  });
  return row.id;
}

async function order(storeId: string, onBranchId: string, shiftIds: (string | null)[]) {
  const created = await prisma.order.create({
    data: { storeId, branchId: onBranchId, channel: 'POS', saleNumber: saleNumber++, subtotal: 1000, total: 1000 },
  });
  for (const cashShiftId of shiftIds) {
    await prisma.orderPayment.create({
      data: { orderId: created.id, method: 'CASH', status: 'CAPTURED', amount: 1000, cashShiftId, paidAt: new Date() },
    });
  }
  return created.id;
}

beforeAll(async () => {
  await cleanup();

  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'orderdetailcashowner', supabaseId: 'order-detail-cash-owner' } });
  ownerId = owner.id;
  await prisma.subscription.create({ data: { userId: ownerId, accountType: AccountType.ENTERPRISE } });
  for (const key of Object.keys(USER_EMAILS) as UserKey[]) {
    const user = await prisma.user.create({
      data: {
        email: USER_EMAILS[key],
        username: `orderdetailcash${key}`,
        supabaseId: `order-detail-cash-${key}`,
        displayName: key === 'ana' ? 'Ana' : key === 'gone' ? 'Usuario eliminado' : null,
        isAnonymized: key === 'gone',
      },
    });
    userIds[key] = user.id;
  }

  // The preview store, "Opcional"
  await prisma.store.create({ data: { id: STORE_ID, name: 'Order Detail Cash Store', subdomain: 'order-detail-cash-test-store', ownerId } });
  branchId = (await prisma.branch.create({ data: { name: 'Main', storeId: STORE_ID, isMain: true } })).id;
  await prisma.storeCashSettings.create({ data: { storeId: STORE_ID, mode: 'OPTIONAL', closeTolerance: 0, blindClose: true } });
  const main = await prisma.cashRegister.create({ data: { storeId: STORE_ID, branchId, name: 'Caja principal' } });
  const second = await prisma.cashRegister.create({ data: { storeId: STORE_ID, branchId, name: 'Caja 2' } });

  closedShiftId = await shift({ storeId: STORE_ID, branchId, registerId: main.id, userId: userIds.ana, status: 'CLOSED' });
  goneShiftId = await shift({ storeId: STORE_ID, branchId, registerId: main.id, userId: userIds.gone, status: 'CLOSED' });
  viewerOpenShiftId = await shift({ storeId: STORE_ID, branchId, registerId: second.id, userId: userIds.viewer, status: 'OPEN' });

  // A store outside the flag whose row says "Obligatorio"
  const outside = await prisma.store.create({ data: { name: 'Order Detail Cash Outside', subdomain: 'order-detail-cash-outside-test-store', ownerId } });
  outsideStoreId = outside.id;
  outsideBranchId = (await prisma.branch.create({ data: { name: 'Main', storeId: outsideStoreId, isMain: true } })).id;
  await prisma.storeCashSettings.create({ data: { storeId: outsideStoreId, mode: 'REQUIRED', closeTolerance: 0, blindClose: true } });
  const outsideRegister = await prisma.cashRegister.create({ data: { storeId: outsideStoreId, branchId: outsideBranchId, name: 'Caja de afuera' } });
  foreignShiftId = await shift({ storeId: outsideStoreId, branchId: outsideBranchId, registerId: outsideRegister.id, userId: userIds.ana, status: 'CLOSED' });
  const outsideRegister2 = await prisma.cashRegister.create({ data: { storeId: outsideStoreId, branchId: outsideBranchId, name: 'Caja de afuera 2' } });
  outsideViewerShiftId = await shift({ storeId: outsideStoreId, branchId: outsideBranchId, registerId: outsideRegister2.id, userId: userIds.viewer, status: 'OPEN' });

  // This store's order: a payment of Ana's closed shift, one of the anonymized
  // cashier, one pointing at the other store's shift, one "sin caja"
  orderId = await order(STORE_ID, branchId, [closedShiftId, goneShiftId, foreignShiftId, null]);
  outsideOrderId = await order(outsideStoreId, outsideBranchId, [null]);
});

afterAll(async () => {
  await cleanup();
});

describe('getOrderDetailCashContextData (base de pruebas)', () => {
  it('"Opcional": el modo, el turno abierto propio y el turno de cada pago; el de otra tienda no aparece', async () => {
    await setMode('OPTIONAL');
    const result = await getOrderDetailCashContextData(orderId, STORE_ID, userIds.viewer);

    expect(result.mode).toBe('OPTIONAL');
    expect(result.openShift).toEqual({ id: viewerOpenShiftId, registerName: 'Caja 2' });
    expect(Object.keys(result.paymentShifts).sort()).toEqual([closedShiftId, goneShiftId].sort());
    expect(result.paymentShifts[foreignShiftId]).toBeUndefined();
    expect(result.paymentShifts[closedShiftId]).toEqual({
      status: 'CLOSED',
      registerName: 'Caja principal',
      cashierName: 'Ana',
      openedAt: OPENED_AT.toISOString(),
      isViewerShift: false,
    });
  });

  it('cajero anonimizado: sin nombre', async () => {
    await setMode('OPTIONAL');
    const result = await getOrderDetailCashContextData(orderId, STORE_ID, userIds.viewer);
    expect(result.paymentShifts[goneShiftId].cashierName).toBeNull();
  });

  it('mirado por Ana: su turno cerrado queda marcado como propio y ella no tiene turno abierto en esta tienda', async () => {
    await setMode('OPTIONAL');
    const result = await getOrderDetailCashContextData(orderId, STORE_ID, userIds.ana);
    expect(result.paymentShifts[closedShiftId].isViewerShift).toBe(true);
    // Ana's shift in the other store is not "her open shift" here (and it's closed anyway)
    expect(result.openShift).toBeNull();
  });

  it('"Sin cajas" con la bandera: no devuelve el turno abierto del que mira, pero sí los turnos de los pagos', async () => {
    await setMode('DISABLED');
    const result = await getOrderDetailCashContextData(orderId, STORE_ID, userIds.viewer);
    expect(result.mode).toBe('DISABLED');
    expect(result.openShift).toBeNull();
    expect(Object.keys(result.paymentShifts).sort()).toEqual([closedShiftId, goneShiftId].sort());
  });

  it('tienda fuera de la bandera, aunque su fila diga "Obligatorio" y el que mira tenga un turno abierto ahí: "Sin cajas" y nada de cajas', async () => {
    const result = await getOrderDetailCashContextData(outsideOrderId, outsideStoreId, userIds.viewer);
    expect(outsideViewerShiftId).toBeTruthy();
    expect(result).toEqual({ mode: 'DISABLED', openShift: null, paymentShifts: {} });
  });

  it('una orden de otra tienda pedida con este storeId: sin turnos de pagos', async () => {
    await setMode('OPTIONAL');
    const result = await getOrderDetailCashContextData(outsideOrderId, STORE_ID, userIds.viewer);
    expect(result.paymentShifts).toEqual({});
  });
});
