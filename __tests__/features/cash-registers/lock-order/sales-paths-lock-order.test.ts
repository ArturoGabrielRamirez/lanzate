/**
 * Venta del POS y cobro posterior con turno — orden de bloqueos (spec §4.0,
 * §4.9, §9.1; etapa 7)
 *
 * - Venta del POS: tienda KEY SHARE → sucursales KEY SHARE → (lecturas) →
 *   turno SHARE → número de venta → orden → … → pagos → (turno cerrado) ajuste
 *   → evento. Ningún insert antes del bloqueo del turno.
 * - Registrar pago: orden FOR UPDATE → (lecturas) → turno SHARE → recargo →
 *   pagos.
 * - Ninguna consulta usa FOR UPDATE sobre cash_shifts, cash_registers,
 *   cash_movements ni store_employees.
 *
 * Sin base: `@/lib/prisma` está mockeado con una transacción falsa que anota
 * cada consulta cruda y cada llamada de Prisma; los pasos de datos de ventas
 * (precio, orden, ítems, número, pagos) son espías que anotan en la misma
 * lista. Las reglas de pago (`validatePosPayments`), el resolver del turno, la
 * lectura del modo y el ajuste son los reales. Los casos de cambio de método y
 * de reembolso (etapa 8a) se suman a este archivo en esa etapa.
 */

import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import type { CashActorContext } from '@/features/cash-registers/types/cash-registers.types';

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const REAL_STORE_ID = 'a-real-store-outside-the-flag';
const BRANCH_ID = 'branch-1';
const USER_ID = 'user-1';
const SHIFT_ID = 'shift-1';
const ORDER_ID = 'order-1';

/** Every call, in order: `model.method`, `$queryRaw: <sql>`, `$executeRaw: <sql>` or `step: <name>`. */
let calls: string[] = [];
let addPaymentArgs: Array<Record<string, unknown>> = [];
let notified: Array<Record<string, unknown>> = [];
let cashMode: 'DISABLED' | 'OPTIONAL' | 'REQUIRED' = 'OPTIONAL';
let openShift: { branch_id: string } | null = { branch_id: BRANCH_ID };
let shiftById: { status: 'OPEN' | 'CLOSED' | 'CONFLICT'; opened_by_user_id: string; store_id: string } | null = null;

function sqlText(arg: unknown): string {
  const sql = (arg as { sql?: string } | undefined)?.sql ?? String(arg);
  return sql.replace(/\s+/g, ' ').trim();
}

const fakeTx = new Proxy(
  {},
  {
    get(_target, model: string) {
      if (model === '$queryRaw') {
        return async (arg: unknown) => {
          const sql = sqlText(arg);
          calls.push(`$queryRaw: ${sql}`);
          if (sql.includes('FROM "branches"')) {
            return [{ id: BRANCH_ID, deletedAt: null, supportsDelivery: true, supportsPickup: true, deliveryFlatRate: null, deliveryFreeAbove: null }];
          }
          if (sql.includes("FROM cash_shifts WHERE store_id") && sql.includes("status = 'OPEN'")) {
            return openShift ? [{ id: SHIFT_ID, store_id: STORE_ID, register_id: 'reg-1', status: 'OPEN', opened_by_user_id: USER_ID, ...openShift }] : [];
          }
          if (sql.includes('FROM cash_shifts WHERE id =')) {
            return shiftById ? [{ id: SHIFT_ID, branch_id: BRANCH_ID, register_id: 'reg-1', ...shiftById }] : [];
          }
          return [{ id: STORE_ID }];
        };
      }
      if (model === '$executeRaw') {
        return async (arg: unknown) => {
          calls.push(`$executeRaw: ${sqlText(arg)}`);
          return 1;
        };
      }
      return new Proxy(
        {},
        {
          get(_inner, method: string) {
            return async () => {
              calls.push(`${model}.${method}`);
              if (model === 'storeCashSettings' && method === 'findUnique') {
                return { mode: cashMode, closeTolerance: new Prisma.Decimal(0), blindClose: true, largeExpenseThreshold: null };
              }
              if (model === 'order' && method === 'findUniqueOrThrow') {
                return { total: new Prisma.Decimal(1000), surchargeTotal: new Prisma.Decimal(0), payments: [] };
              }
              if (model === 'order' && method === 'findUnique') return { paymentStatus: 'PAID' };
              if (model === 'orderFulfillment' && method === 'count') return 1;
              if (method === 'findMany') return [];
              return null;
            };
          },
        },
      );
    },
  },
);

mock.module('@/lib/prisma', () => ({
  prisma: {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakeTx),
    order: {
      findFirst: async () => ({ id: ORDER_ID, branchId: BRANCH_ID, storeId: STORE_ID }),
      findUnique: async () => ({
        id: ORDER_ID,
        saleNumber: 1,
        total: new Prisma.Decimal(1000),
        createdAt: new Date(),
        lifecycleStatus: 'COMPLETED',
        paymentStatus: 'PAID',
        items: [{ quantity: 1 }],
      }),
    },
  },
}));
mock.module('@/features/sales/data/get-pos-order-context.data', () => ({
  getPosOrderContextData: async () => ({
    taxRate: 0,
    settings: { fiadoEnabled: false, multiplePaymentsEnabled: true, payLaterEnabled: true, reservationsEnabled: true, minimumOrderAmount: null, maximumOrderAmount: null },
    branchMethods: [
      { method: 'CASH', customKey: null, label: null, isEnabled: true },
      { method: 'CARD', customKey: null, label: null, isEnabled: true },
    ],
    surcharges: {},
  }),
}));
mock.module('@/features/marketplace/services/verify-pos-mp-payments.service', () => ({
  verifyPosMpPaymentsService: async () => ({ warnings: [], verifiedById: new Map() }),
}));
mock.module('@/features/sales/data/resolve-order-lines.data', () => ({
  resolveOrderLinesData: async (_tx: unknown, _storeId: string, items: Array<Record<string, unknown>>) => ({
    items: items.map((item) => ({ ...item, isDigital: false })),
    unavailableProducts: [],
  }),
}));
mock.module('@/features/sales/services/price-pos-cart.service', () => ({
  pricePosCartService: async ({ items }: { items: Array<Record<string, unknown>> }) => {
    calls.push('step: price');
    return {
      lines: items.map((item) => ({ item, listPrice: 1000, effectivePrice: 1000, saleEventIds: [], appliedEvents: [] })),
      totals: { subtotal: 1000, total: 1000, discountTotal: 0, taxTotal: 0, shippingTotal: 0, belowMinimum: false, aboveMaximum: false },
    };
  },
}));
mock.module('@/features/sales/data/get-next-sale-number.data', () => ({
  getNextSaleNumberData: async () => {
    calls.push('step: saleNumber');
    return 1;
  },
}));
mock.module('@/features/sales/data/create-order.data', () => ({
  createOrderData: async () => {
    calls.push('step: insert order');
    return { id: ORDER_ID, saleNumber: 1 };
  },
}));
mock.module('@/features/sales/data/create-order-fulfillments.data', () => ({
  createOrderFulfillmentsData: async () => {
    calls.push('step: insert fulfillments');
    return new Map();
  },
}));
mock.module('@/features/sales/data/create-order-items.data', () => ({
  createOrderItemsData: async () => {
    calls.push('step: insert items');
    return [{ id: 'order-item-1' }];
  },
}));
mock.module('@/features/sales/data/add-order-payment.data', () => ({
  addOrderPaymentData: async (args: Record<string, unknown>) => {
    calls.push('step: insert payments');
    addPaymentArgs.push(args);
    return [];
  },
}));
mock.module('@/features/sales/data/refresh-order-surcharge.data', () => ({
  refreshOrderSurchargeData: async () => {
    calls.push('step: refresh surcharge');
  },
}));
mock.module('@/features/sales/services/send-digital-download-email.service', () => ({ sendDigitalDownloadEmailService: async () => {} }));
mock.module('@/features/sales/services/retire-order-mp-payment-links.service', () => ({ retireOrderMpPaymentLinksService: async () => {} }));
mock.module('@/features/sales/data/snapshot-payment-alias.data', () => ({ snapshotPaymentAliasData: async () => {} }));
mock.module('@/features/sales/data/update-payment-reference.data', () => ({ updatePaymentReferenceData: async () => {} }));
mock.module('@/features/notifications/utils/fire-notification', () => ({ fireNotification: () => {} }));
mock.module('@/features/global/utils/fire-log', () => ({ fireLog: () => {} }));
mock.module('@/features/cash-registers/services/notify-cash-event.service', () => ({
  notifyCashEvent: (event: Record<string, unknown>) => {
    calls.push('step: notifyCashEvent');
    notified.push(event);
  },
}));

const { createOrderTransaction } = await import('@/features/sales/services/create-order-transaction.service');
const { addOrderPaymentService } = await import('@/features/sales/services/add-order-payment.service');

const employee: CashActorContext = { isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: false };
const owner: CashActorContext = { isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true };

const LOCK_TIMEOUT = "$executeRaw: SET LOCAL lock_timeout = '10s'";
const STORE_LOCK = '$queryRaw: SELECT id FROM "stores" WHERE id = ? FOR KEY SHARE';
const BRANCH_LOCK =
  '$queryRaw: SELECT id, deleted_at AS "deletedAt", supports_delivery AS "supportsDelivery", supports_pickup AS "supportsPickup", delivery_flat_rate AS "deliveryFlatRate", delivery_free_above AS "deliveryFreeAbove" FROM "branches" WHERE id IN (?) AND store_id = ? ORDER BY id FOR KEY SHARE';
const OPEN_SHIFT_LOCK =
  "$queryRaw: SELECT id, store_id, branch_id, register_id, status, opened_by_user_id FROM cash_shifts WHERE store_id = ? AND opened_by_user_id = ? AND status = 'OPEN' FOR SHARE";
const SHIFT_BY_ID_LOCK =
  '$queryRaw: SELECT id, store_id, branch_id, register_id, status, opened_by_user_id FROM cash_shifts WHERE id = ? FOR SHARE';
const ORDER_LOCK = '$executeRaw: SELECT 1 FROM orders WHERE id = ? FOR UPDATE';

function sell(
  options: {
    storeId?: string;
    actor?: CashActorContext | null;
    offlineQueuedAt?: string;
    cashShiftId?: string | null;
    checkoutMode?: 'PAID' | 'UNPAID' | 'RESERVED';
    payments?: Array<{ method: 'CASH' | 'CARD'; amount: number }>;
  } = {},
) {
  const actor = options.actor === undefined ? employee : options.actor;
  return createOrderTransaction({
    channel: 'POS',
    actorUserId: USER_ID,
    cashActor: actor ?? undefined,
    orderInput: {
      storeId: options.storeId ?? STORE_ID,
      branchId: BRANCH_ID,
      checkoutMode: options.checkoutMode ?? 'PAID',
      fulfillmentType: 'PICKUP',
      offlineQueuedAt: options.offlineQueuedAt,
      cashShiftId: options.cashShiftId,
      payments: options.payments ?? [{ method: 'CASH', amount: 1000 }],
      items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
    } as never,
  });
}

async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

/** No lock of this file's paths ever asks FOR UPDATE on a cash row or an employee. */
function expectNoForUpdateOnCashRows() {
  for (const call of calls.filter((entry) => entry.startsWith('$queryRaw'))) {
    if (/cash_shifts|cash_registers|cash_movements|cash_supplier_payments|store_employees/.test(call)) {
      expect(call).not.toContain('FOR UPDATE');
    }
  }
}

beforeEach(() => {
  calls = [];
  addPaymentArgs = [];
  notified = [];
  cashMode = 'OPTIONAL';
  openShift = { branch_id: BRANCH_ID };
  shiftById = null;
});

describe('venta del POS con turno: orden de bloqueos', () => {
  it('en línea con turno abierto: tienda → sucursal → turno SHARE → número → orden → pagos → evento, en ese orden exacto', async () => {
    await sell({ cashShiftId: SHIFT_ID });

    // The pure reads in between (products, cash settings) are listed too: nothing writes before the shift lock.
    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      BRANCH_LOCK,
      'product.findMany',
      'step: price',
      'storeCashSettings.findUnique',
      OPEN_SHIFT_LOCK,
      'step: saleNumber',
      'step: insert order',
      'step: insert fulfillments',
      'step: insert items',
      'step: insert payments',
      'orderEvent.create',
    ]);
    expect(addPaymentArgs).toHaveLength(1);
    expect(addPaymentArgs[0].cashShiftId).toBe(SHIFT_ID);
    // Online: paidAt is left to "now"
    expect(addPaymentArgs[0].paidAt).toBeUndefined();
    expectNoForUpdateOnCashRows();
  });

  it('ningún insert ni escritura aparece antes del bloqueo del turno', async () => {
    await sell();

    const shiftLock = calls.indexOf(OPEN_SHIFT_LOCK);
    expect(shiftLock).toBeGreaterThan(0);
    const writes = calls.filter((call) => call.startsWith('step: insert') || call === 'step: saleNumber' || call === 'orderEvent.create');
    expect(writes.length).toBeGreaterThan(0);
    for (const write of writes) expect(calls.indexOf(write)).toBeGreaterThan(shiftLock);
    // The store and the branches come first
    expect(calls.indexOf(STORE_LOCK)).toBeLessThan(calls.indexOf(BRANCH_LOCK));
    expect(calls.indexOf(BRANCH_LOCK)).toBeLessThan(shiftLock);
  });

  it('sin conexión con un turno cerrado: turno por id SHARE → … → pagos (con paidAt) → ajuste → evento → aviso después', async () => {
    shiftById = { status: 'CLOSED', opened_by_user_id: USER_ID, store_id: STORE_ID };
    const queuedAt = new Date(Date.now() - 3 * 60 * 60 * 1000);

    await sell({ offlineQueuedAt: queuedAt.toISOString(), cashShiftId: SHIFT_ID });

    expect(calls).toEqual([
      LOCK_TIMEOUT,
      STORE_LOCK,
      BRANCH_LOCK,
      'product.findMany',
      'step: price',
      'storeCashSettings.findUnique',
      SHIFT_BY_ID_LOCK,
      'step: saleNumber',
      'step: insert order',
      'step: insert fulfillments',
      'step: insert items',
      'step: insert payments',
      'cashShiftAdjustment.createMany',
      'orderEvent.create',
      'step: notifyCashEvent',
    ]);
    expect(calls.indexOf('cashShiftAdjustment.createMany')).toBeGreaterThan(calls.indexOf(SHIFT_BY_ID_LOCK));
    expect(addPaymentArgs[0].cashShiftId).toBe(SHIFT_ID);
    expect((addPaymentArgs[0].paidAt as Date).getTime()).toBe(queuedAt.getTime());
    expect(notified).toEqual([expect.objectContaining({ kind: 'LATE_ADJUSTMENT', storeId: STORE_ID, shiftId: SHIFT_ID, adjustmentKind: 'LATE_OFFLINE_SALE', orderId: ORDER_ID })]);
    expectNoForUpdateOnCashRows();
  });

  it('sin conexión con un turno todavía abierto: sin ajuste ni aviso, pero con paidAt de la venta', async () => {
    shiftById = { status: 'OPEN', opened_by_user_id: USER_ID, store_id: STORE_ID };
    const queuedAt = new Date(Date.now() - 60 * 60 * 1000);

    await sell({ offlineQueuedAt: queuedAt.toISOString(), cashShiftId: SHIFT_ID });

    expect(calls).not.toContain('cashShiftAdjustment.createMany');
    expect(notified).toHaveLength(0);
    expect((addPaymentArgs[0].paidAt as Date).getTime()).toBe(queuedAt.getTime());
    expect(addPaymentArgs[0].cashShiftId).toBe(SHIFT_ID);
  });

  it('rechazo en línea (REQUIRED, empleado sin turno): nada se escribe, el número ni se toma', async () => {
    cashMode = 'REQUIRED';
    openShift = null;

    const error = await rejectionOf(sell());

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED);
    expect(calls).toContain(OPEN_SHIFT_LOCK);
    expect(calls.filter((call) => call.startsWith('step: insert') || call === 'step: saleNumber' || call === 'orderEvent.create')).toEqual([]);
  });

  it('"Pagar después" (UNPAID) también toma el turno (en REQUIRED hay que tenerlo), sin pagos ni ajuste', async () => {
    await sell({ checkoutMode: 'UNPAID', payments: [] });

    expect(calls).toContain(OPEN_SHIFT_LOCK);
    expect(calls).not.toContain('step: insert payments');
    expect(calls).not.toContain('cashShiftAdjustment.createMany');
  });

  it('"Sin cajas": se lee el modo, no se bloquea ningún turno y el pago queda sin turno', async () => {
    cashMode = 'DISABLED';

    await sell();

    expect(calls).toContain('storeCashSettings.findUnique');
    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
    expect(addPaymentArgs[0].cashShiftId).toBeNull();
  });

  it('una tienda fuera de la bandera: no se lee nada de cajas', async () => {
    await sell({ storeId: REAL_STORE_ID });

    expect(calls).not.toContain('storeCashSettings.findUnique');
    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
    expect(addPaymentArgs[0].cashShiftId).toBeNull();
    expect(addPaymentArgs[0].paidAt).toBeUndefined();
  });

  it('sin actor de caja (la venta no viene de la acción del POS): no se lee nada de cajas', async () => {
    await sell({ actor: null });

    expect(calls).not.toContain('storeCashSettings.findUnique');
    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
    expect(addPaymentArgs[0].cashShiftId).toBeNull();
  });

  it('el dueño sin turno en REQUIRED vende "sin caja": toma la lectura del turno y sigue', async () => {
    cashMode = 'REQUIRED';
    openShift = null;

    await sell({ actor: owner });

    expect(calls).toContain(OPEN_SHIFT_LOCK);
    expect(addPaymentArgs[0].cashShiftId).toBeNull();
  });
});

describe('registrar pago (cobro posterior) con turno: orden de bloqueos', () => {
  const pay = (payments: Array<{ method: 'CASH' | 'CARD'; amount: number }> = [{ method: 'CASH', amount: 1000 }], cashActor: CashActorContext | null = employee, storeId = STORE_ID) =>
    addOrderPaymentService(USER_ID, storeId, { orderId: ORDER_ID, payments, cashActor: cashActor ?? undefined });

  const withoutLockTimeout = () => calls.filter((call) => call !== LOCK_TIMEOUT);

  it('orden FOR UPDATE → (lee el saldo) → modo → turno SHARE → recargo → pagos, en ese orden exacto', async () => {
    await pay();

    expect(withoutLockTimeout()).toEqual([
      ORDER_LOCK,
      'order.findUniqueOrThrow',
      'storeCashSettings.findUnique',
      OPEN_SHIFT_LOCK,
      'step: refresh surcharge',
      'orderFulfillment.count',
      'step: insert payments',
      'order.findUnique',
    ]);
    expect(addPaymentArgs[0].cashShiftId).toBe(SHIFT_ID);
    // A later payment is dated now: the service never passes paidAt
    expect(addPaymentArgs[0].paidAt).toBeUndefined();
    expectNoForUpdateOnCashRows();
  });

  it('ninguna escritura antes del bloqueo del turno, y la orden se bloquea primero', async () => {
    await pay();

    const shiftLock = calls.indexOf(OPEN_SHIFT_LOCK);
    expect(calls.indexOf(ORDER_LOCK)).toBeLessThan(shiftLock);
    expect(calls.indexOf('step: refresh surcharge')).toBeGreaterThan(shiftLock);
    expect(calls.indexOf('step: insert payments')).toBeGreaterThan(shiftLock);
  });

  it('REQUIRED, efectivo, empleado sin turno: rechaza antes de escribir nada', async () => {
    cashMode = 'REQUIRED';
    openShift = null;

    const error = await rejectionOf(pay());

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED_FOR_CASH);
    expect(calls).not.toContain('step: refresh surcharge');
    expect(calls).not.toContain('step: insert payments');
  });

  it('"Sin cajas": el pago queda sin turno y no se bloquea ninguno', async () => {
    cashMode = 'DISABLED';

    await pay();

    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
    expect(addPaymentArgs[0].cashShiftId).toBeNull();
  });

  it('una tienda fuera de la bandera: no se lee nada de cajas', async () => {
    await pay(undefined, employee, REAL_STORE_ID);

    expect(calls).not.toContain('storeCashSettings.findUnique');
    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
    expect(addPaymentArgs[0].cashShiftId).toBeNull();
  });

  it('sin actor de caja: no se lee nada de cajas', async () => {
    await pay(undefined, null);

    expect(calls).not.toContain('storeCashSettings.findUnique');
    expect(addPaymentArgs[0].cashShiftId).toBeNull();
  });
});
