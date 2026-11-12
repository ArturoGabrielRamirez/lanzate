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
 * lectura del modo y el ajuste son los reales.
 *
 * Etapa 8a (spec §4.9, §4.10, §9.1), todas con la misma forma — orden FOR UPDATE
 * → (lecturas) → turno SHARE → filas/stock, y ningún FOR UPDATE sobre cajas ni
 * turnos:
 * - Cambiar método: turno cerrado (ajustes −viejo +nuevo, un groupId, aviso
 *   después), turno abierto, sin caja, mismo método.
 * - Anular pago: igual, con un solo ajuste.
 * - Reembolso local: desde el cajón, fuera del cajón, dueño sin caja, "Sin
 *   cajas", tienda fuera de la bandera.
 * - Cancelar con seña: el turno antes de liberar reservas y devolver stock.
 * Los pasos de datos pesados (recálculo del estado, reservas, stock, cancelación)
 * son espías que anotan en la misma lista.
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

// Stage 8a: what the payment / order the change, void, refund and cancel paths read
/** The argument of the last Prisma model call, by `model.method`. */
let callArgs: Record<string, unknown> = {};
let paymentRow: { status: string; method: string; amount: Prisma.Decimal; cashShiftId: string | null; paidAt: Date } = {
  status: 'CAPTURED',
  method: 'CASH',
  amount: new Prisma.Decimal(1000),
  cashShiftId: 'shift-1',
  paidAt: new Date('2026-11-01T15:00:00Z'),
};
/** The store the order read inside the transaction belongs to (outside the flag when it is `REAL_STORE_ID`). */
let orderStoreId: string = STORE_ID;
/** What `getOrderLocalRefundableAmountData` answers when cancelling (the deposit left to decide on). */
let localRefundable = 200;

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
            return async (args?: unknown) => {
              calls.push(`${model}.${method}`);
              callArgs[`${model}.${method}`] = args;
              if (model === 'storeCashSettings' && method === 'findUnique') {
                return { mode: cashMode, closeTolerance: new Prisma.Decimal(0), blindClose: true, largeExpenseThreshold: null };
              }
              if (model === 'order' && method === 'findUniqueOrThrow') {
                return {
                  total: new Prisma.Decimal(1000),
                  surchargeTotal: new Prisma.Decimal(0),
                  payments: [],
                  lifecycleStatus: 'OPEN',
                  paymentStatus: 'PAID',
                  paidTotal: new Prisma.Decimal(1000),
                };
              }
              if (model === 'order' && method === 'findUnique') {
                return {
                  id: ORDER_ID,
                  storeId: orderStoreId,
                  currency: 'ARS',
                  items: [],
                  saleNumber: 1,
                  paymentStatus: 'PAID',
                  lifecycleStatus: 'OPEN',
                  paidTotal: new Prisma.Decimal(1000),
                };
              }
              if (model === 'orderPayment' && method === 'findUnique') {
                return { id: 'payment-1', orderId: ORDER_ID, metadata: null, customKey: null, methodLabel: null, surchargeAmount: new Prisma.Decimal(0), currency: 'ARS', mpPaymentId: null, mpExternalReference: null, mpPreferenceId: null, ...paymentRow };
              }
              if (model === 'orderPayment' && method === 'create') return { id: 'payment-new' };
              if (model === 'orderRefund' && method === 'create') return { id: 'refund-1' };
              if (method === 'aggregate') return { _sum: { amount: null } };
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
mock.module('@/features/sales/data/recalculate-order-payment-status.data', () => ({
  recalculateOrderPaymentStatus: async () => {
    calls.push('step: recalc');
    return 'PAID';
  },
}));
mock.module('@/features/sales/data/cancel-order-fulfillments.data', () => ({
  cancelOrderFulfillmentsData: async () => {
    calls.push('step: cancel fulfillments');
  },
}));
mock.module('@/features/sales/data/revoke-digital-grants.data', () => ({
  revokeDigitalGrantsData: async () => {
    calls.push('step: revoke digital grants');
  },
}));
mock.module('@/features/sales/data/restock-order-inventory.data', () => ({
  restockOrderInventoryData: async () => {
    calls.push('step: restock');
  },
}));
mock.module('@/features/sales/data/update-order-cancelled.data', () => ({
  updateOrderCancelledData: async () => {
    calls.push('step: mark cancelled');
    return { id: ORDER_ID, currency: 'ARS' };
  },
}));
mock.module('@/features/sales/data/get-order-local-refundable-amount.data', () => ({
  getOrderLocalRefundableAmountData: async () => {
    calls.push('step: local refundable');
    return new Prisma.Decimal(localRefundable);
  },
}));
mock.module('@/features/global/data/insert-activity-log.data', () => ({ insertActivityLog: async () => {} }));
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
const { changeOrderPaymentMethodService } = await import('@/features/sales/services/change-order-payment-method.service');
const { voidOrderPaymentService } = await import('@/features/sales/services/void-order-payment.service');
const { createOrderRefundService } = await import('@/features/sales/services/create-order-refund.service');
const { cancelOrderService } = await import('@/features/sales/services/cancel-order.service');

const employee: CashActorContext = { isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: false };
const owner: CashActorContext = { isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true };
const supervisor: CashActorContext = { isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: true };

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
  callArgs = {};
  paymentRow = { status: 'CAPTURED', method: 'CASH', amount: new Prisma.Decimal(1000), cashShiftId: SHIFT_ID, paidAt: new Date('2026-11-01T15:00:00Z') };
  orderStoreId = STORE_ID;
  localRefundable = 200;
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

// ─── Stage 8a ────────────────────────────────────────────────────────────────

type AdjustmentRow = { kind: string; method: string; amount: { toNumber(): number }; reason: string | null; groupId: string; orderPaymentId: string | null };
const adjustmentRows = () => (callArgs['cashShiftAdjustment.createMany'] as { data: AdjustmentRow[] }).data;

const CLOSED_SHIFT = { status: 'CLOSED', opened_by_user_id: USER_ID, store_id: STORE_ID } as const;
const OPEN_SHIFT = { status: 'OPEN', opened_by_user_id: USER_ID, store_id: STORE_ID } as const;
const RELEASE_RESERVATIONS = "$executeRaw: UPDATE inventory_reservations SET status = 'RELEASED', released_at = NOW() WHERE order_id = ? AND status = 'ACTIVE'";

describe('cambiar método de un pago con turno: orden de bloqueos', () => {
  const change = (actor: CashActorContext | null = supervisor, input: { reason?: string; newMethod?: 'CARD' | 'CASH'; actorUserId?: string } = {}) =>
    changeOrderPaymentMethodService(input.actorUserId ?? 'supervisor-1', STORE_ID, {
      orderId: ORDER_ID,
      paymentId: 'payment-1',
      newMethod: input.newMethod ?? 'CARD',
      reason: input.reason,
      cashActor: actor ?? undefined,
    });

  it('turno cerrado: orden FOR UPDATE → pago → turno SHARE → cancela → crea → ajustes → evento → aviso, en ese orden exacto', async () => {
    shiftById = CLOSED_SHIFT;

    await change(supervisor, { reason: 'Era tarjeta' });

    expect(calls).toEqual([
      ORDER_LOCK,
      'orderPayment.findUnique',
      'order.findUniqueOrThrow',
      SHIFT_BY_ID_LOCK,
      'orderPayment.update',
      'orderPayment.create',
      'cashShiftAdjustment.createMany',
      'step: recalc',
      'order.findUniqueOrThrow',
      'orderEvent.create',
      'step: notifyCashEvent',
    ]);
    expectNoForUpdateOnCashRows();
  });

  it('turno cerrado: dos ajustes PAYMENT_METHOD_CHANGED (−viejo, +nuevo) con un solo groupId, ligados al pago nuevo y con el motivo', async () => {
    shiftById = CLOSED_SHIFT;

    await change(supervisor, { reason: 'Era tarjeta' });

    const rows = adjustmentRows();
    expect(rows.map((row) => [row.kind, row.method, row.amount.toNumber(), row.reason])).toEqual([
      ['PAYMENT_METHOD_CHANGED', 'CASH', -1000, 'Era tarjeta'],
      ['PAYMENT_METHOD_CHANGED', 'CARD', 1000, 'Era tarjeta'],
    ]);
    expect(new Set(rows.map((row) => row.groupId)).size).toBe(1);
    expect(rows.every((row) => row.orderPaymentId === 'payment-new')).toBe(true);
    expect(notified).toEqual([expect.objectContaining({ kind: 'LATE_ADJUSTMENT', storeId: STORE_ID, shiftId: SHIFT_ID, adjustmentKind: 'PAYMENT_METHOD_CHANGED', orderId: ORDER_ID, actorUserId: 'supervisor-1' })]);
  });

  it('el pago nuevo hereda el turno y el paidAt del viejo', async () => {
    shiftById = CLOSED_SHIFT;

    await change(supervisor, { reason: 'Era tarjeta' });

    const created = (callArgs['orderPayment.create'] as { data: Record<string, unknown> }).data;
    expect(created.cashShiftId).toBe(SHIFT_ID);
    expect((created.paidAt as Date).getTime()).toBe(paymentRow.paidAt.getTime());
    expect(created.method).toBe('CARD');
  });

  it('ninguna escritura antes del bloqueo del turno', async () => {
    shiftById = CLOSED_SHIFT;

    await change(supervisor, { reason: 'Era tarjeta' });

    const shiftLock = calls.indexOf(SHIFT_BY_ID_LOCK);
    expect(calls.indexOf(ORDER_LOCK)).toBeLessThan(shiftLock);
    for (const write of ['orderPayment.update', 'orderPayment.create', 'cashShiftAdjustment.createMany', 'orderEvent.create']) {
      expect(calls.indexOf(write)).toBeGreaterThan(shiftLock);
    }
  });

  it('turno cerrado, cajero (no supervisor): CASH_SHIFT_CLOSED_PAYMENT_LOCKED y no se escribe nada', async () => {
    shiftById = CLOSED_SHIFT;

    const error = await rejectionOf(change(employee, { reason: 'Era tarjeta', actorUserId: USER_ID }));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CLOSED_PAYMENT_LOCKED);
    expect(calls).toEqual([ORDER_LOCK, 'orderPayment.findUnique', 'order.findUniqueOrThrow', SHIFT_BY_ID_LOCK]);
    expect(notified).toEqual([]);
  });

  it('turno cerrado, supervisor sin motivo: ADJUSTMENT_REASON_REQUIRED y no se escribe nada (también con motivo en blanco)', async () => {
    shiftById = CLOSED_SHIFT;

    for (const reason of [undefined, '   ']) {
      calls = [];
      expect(await rejectionOf(change(supervisor, { reason }))).toBe(CASH_REGISTERS_ERROR_MESSAGES.ADJUSTMENT_REASON_REQUIRED);
      expect(calls).toEqual([ORDER_LOCK, 'orderPayment.findUnique', 'order.findUniqueOrThrow', SHIFT_BY_ID_LOCK]);
    }
  });

  it('turno abierto, su cajero: cambia sin ajuste ni aviso; otro cajero: CASH_SHIFT_PAYMENT_LOCKED; supervisor ajeno: puede', async () => {
    shiftById = OPEN_SHIFT;

    await change(employee, { actorUserId: USER_ID });
    expect(calls).not.toContain('cashShiftAdjustment.createMany');
    expect(notified).toEqual([]);

    calls = [];
    expect(await rejectionOf(change(employee, { actorUserId: 'someone-else' }))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_PAYMENT_LOCKED);
    expect(calls).not.toContain('orderPayment.update');

    calls = [];
    await change(supervisor);
    expect(calls).toContain('orderPayment.create');
    expect(calls).not.toContain('cashShiftAdjustment.createMany');
  });

  it('pago "sin caja": no se bloquea ningún turno y sigue como siempre (sin ajuste)', async () => {
    paymentRow = { ...paymentRow, cashShiftId: null };

    await change(employee, { actorUserId: USER_ID });

    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
    expect(calls).not.toContain('cashShiftAdjustment.createMany');
    expect((callArgs['orderPayment.create'] as { data: Record<string, unknown> }).data.cashShiftId).toBeUndefined();
  });

  it('el mismo método: no hace nada, ni siquiera mira el turno', async () => {
    shiftById = CLOSED_SHIFT;

    await change(supervisor, { newMethod: 'CASH' });

    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
    expect(calls).not.toContain('orderPayment.update');
  });

  it('sin actor de caja (quien llama no lo pasa): un turno cerrado queda trabado', async () => {
    shiftById = CLOSED_SHIFT;

    expect(await rejectionOf(change(null, { reason: 'x', actorUserId: USER_ID }))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CLOSED_PAYMENT_LOCKED);
  });
});

describe('anular pago con turno: orden de bloqueos', () => {
  const voidPayment = (actor: CashActorContext | null = supervisor, input: { reason?: string; actorUserId?: string } = {}) =>
    voidOrderPaymentService(input.actorUserId ?? 'supervisor-1', STORE_ID, { orderId: ORDER_ID, paymentId: 'payment-1', reason: input.reason, cashActor: actor ?? undefined });

  it('turno cerrado: orden FOR UPDATE → pago → lecturas → turno SHARE → cancela → ajuste → recargo → evento → aviso, en ese orden exacto', async () => {
    shiftById = CLOSED_SHIFT;

    await voidPayment(supervisor, { reason: 'Seña mal cobrada' });

    expect(calls).toEqual([
      ORDER_LOCK,
      'orderPayment.findUnique',
      'order.findUnique',
      'orderPayment.aggregate',
      'orderRefund.aggregate',
      SHIFT_BY_ID_LOCK,
      'orderPayment.update',
      'cashShiftAdjustment.createMany',
      'step: refresh surcharge',
      'step: recalc',
      'order.findUniqueOrThrow',
      'orderEvent.create',
      'step: notifyCashEvent',
    ]);
    expectNoForUpdateOnCashRows();
  });

  it('turno cerrado: un solo ajuste PAYMENT_VOIDED (−monto del método) con el motivo, y aviso LATE_ADJUSTMENT', async () => {
    shiftById = CLOSED_SHIFT;

    await voidPayment(supervisor, { reason: 'Seña mal cobrada' });

    expect(adjustmentRows().map((row) => [row.kind, row.method, row.amount.toNumber(), row.reason, row.orderPaymentId])).toEqual([['PAYMENT_VOIDED', 'CASH', -1000, 'Seña mal cobrada', 'payment-1']]);
    expect(notified).toEqual([expect.objectContaining({ kind: 'LATE_ADJUSTMENT', shiftId: SHIFT_ID, adjustmentKind: 'PAYMENT_VOIDED', orderId: ORDER_ID })]);
  });

  it('el turno se bloquea antes de cualquier escritura', async () => {
    shiftById = CLOSED_SHIFT;

    await voidPayment(supervisor, { reason: 'x' });

    const shiftLock = calls.indexOf(SHIFT_BY_ID_LOCK);
    for (const write of ['orderPayment.update', 'cashShiftAdjustment.createMany', 'step: refresh surcharge', 'orderEvent.create']) {
      expect(calls.indexOf(write)).toBeGreaterThan(shiftLock);
    }
  });

  it('turno cerrado, cajero: CASH_SHIFT_CLOSED_PAYMENT_LOCKED; supervisor sin motivo: ADJUSTMENT_REASON_REQUIRED; nada se escribe', async () => {
    shiftById = CLOSED_SHIFT;

    expect(await rejectionOf(voidPayment(employee, { reason: 'x', actorUserId: USER_ID }))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CLOSED_PAYMENT_LOCKED);
    expect(await rejectionOf(voidPayment(supervisor))).toBe(CASH_REGISTERS_ERROR_MESSAGES.ADJUSTMENT_REASON_REQUIRED);
    expect(calls).not.toContain('orderPayment.update');
    expect(notified).toEqual([]);
  });

  it('turno abierto: su cajero anula sin ajuste ni aviso; otro cajero: CASH_SHIFT_PAYMENT_LOCKED', async () => {
    shiftById = OPEN_SHIFT;

    await voidPayment(employee, { actorUserId: USER_ID });
    expect(calls).toContain('orderPayment.update');
    expect(calls).not.toContain('cashShiftAdjustment.createMany');
    expect(notified).toEqual([]);

    calls = [];
    expect(await rejectionOf(voidPayment(employee, { actorUserId: 'someone-else' }))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_PAYMENT_LOCKED);
    expect(calls).not.toContain('orderPayment.update');
  });

  it('pago "sin caja": sin consulta de turnos', async () => {
    paymentRow = { ...paymentRow, cashShiftId: null };

    await voidPayment(employee, { actorUserId: USER_ID });

    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
    expect(calls).toContain('orderPayment.update');
  });
});

describe('reembolso local con turno: orden de bloqueos', () => {
  const refund = (cashSource: 'CASH_DRAWER' | 'OUTSIDE_DRAWER' | null | undefined, actor: CashActorContext | null = employee, actorUserId = USER_ID) =>
    createOrderRefundService({ orderId: ORDER_ID, amount: new Prisma.Decimal(300), reason: 'Devolución', actorUserId, cashSource, cashActor: actor ?? undefined });
  const refundData = () => (callArgs['orderRefund.create'] as { data: Record<string, unknown> }).data;

  it('desde el cajón: orden FOR UPDATE → pedido → modo → turno SHARE → saldo → reembolso → estado → evento, en ese orden exacto', async () => {
    await refund('CASH_DRAWER');

    expect(calls).toEqual([
      ORDER_LOCK,
      'order.findUnique',
      'storeCashSettings.findUnique',
      OPEN_SHIFT_LOCK,
      'orderRefund.aggregate',
      'orderRefundItem.findMany',
      'inventoryMovement.findMany',
      'orderRefund.create',
      'step: recalc',
      'orderEvent.create',
    ]);
    expect(refundData()).toMatchObject({ cashSource: 'CASH_DRAWER', cashShiftId: SHIFT_ID });
    expectNoForUpdateOnCashRows();
  });

  it('ninguna escritura antes del bloqueo del turno', async () => {
    await refund('CASH_DRAWER');

    const shiftLock = calls.indexOf(OPEN_SHIFT_LOCK);
    expect(calls.indexOf(ORDER_LOCK)).toBeLessThan(shiftLock);
    for (const write of ['orderRefund.create', 'step: recalc', 'orderEvent.create']) expect(calls.indexOf(write)).toBeGreaterThan(shiftLock);
  });

  it('fuera del cajón: se lee el modo pero no se bloquea ningún turno; el reembolso queda sin turno', async () => {
    await refund('OUTSIDE_DRAWER');

    expect(calls).toContain('storeCashSettings.findUnique');
    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
    expect(refundData()).toMatchObject({ cashSource: 'OUTSIDE_DRAWER', cashShiftId: null });
  });

  it('modo distinto de "Sin cajas" sin cashSource: REFUND_CASH_SOURCE_REQUIRED y no se escribe nada', async () => {
    expect(await rejectionOf(refund(null))).toBe(CASH_REGISTERS_ERROR_MESSAGES.REFUND_CASH_SOURCE_REQUIRED);
    expect(await rejectionOf(refund(undefined))).toBe(CASH_REGISTERS_ERROR_MESSAGES.REFUND_CASH_SOURCE_REQUIRED);
    expect(calls).not.toContain('orderRefund.create');
  });

  it('desde el cajón sin turno: el empleado se rechaza (OPTIONAL y REQUIRED) y el dueño reembolsa "sin caja"', async () => {
    openShift = null;

    for (const mode of ['OPTIONAL', 'REQUIRED'] as const) {
      cashMode = mode;
      calls = [];
      expect(await rejectionOf(refund('CASH_DRAWER'))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED_FOR_CASH);
      expect(calls).not.toContain('orderRefund.create');
    }

    cashMode = 'REQUIRED';
    await refund('CASH_DRAWER', owner, 'owner-1');
    expect(refundData()).toMatchObject({ cashSource: 'CASH_DRAWER', cashShiftId: null });
  });

  it('"Sin cajas": se lee el modo, se ignora lo que mandó el cliente y no se toca ningún turno', async () => {
    cashMode = 'DISABLED';

    await refund('CASH_DRAWER');

    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
    expect(refundData()).toMatchObject({ cashSource: null, cashShiftId: null });
  });

  it('tienda fuera de la bandera o sin actor de caja: no se lee nada de cajas y todo queda null', async () => {
    orderStoreId = REAL_STORE_ID;
    await refund('CASH_DRAWER');
    expect(calls).not.toContain('storeCashSettings.findUnique');
    expect(refundData()).toMatchObject({ cashSource: null, cashShiftId: null });

    orderStoreId = STORE_ID;
    calls = [];
    await refund('CASH_DRAWER', null);
    expect(calls).not.toContain('storeCashSettings.findUnique');
    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
    expect(refundData()).toMatchObject({ cashSource: null, cashShiftId: null });
  });
});

describe('cancelar con seña: orden de bloqueos', () => {
  type Decision = { choice: 'REFUND'; cashSource?: 'CASH_DRAWER' | 'OUTSIDE_DRAWER' | null } | { choice: 'KEEP'; reason: string } | undefined;
  const cancel = (depositDecision: Decision, actor: CashActorContext | null = employee) =>
    cancelOrderService({
      orderId: ORDER_ID,
      cancelledByUserId: USER_ID,
      reasonCode: 'CUSTOMER_REQUEST',
      stockReturnMode: 'RESTOCK_ALL',
      depositDecision,
      cashActor: actor ?? undefined,
    });
  const refundData = () => (callArgs['orderRefund.create'] as { data: Record<string, unknown> }).data;

  it('seña devuelta desde la caja: orden → modo → turno SHARE → reservas → … → stock → cancelada → seña → evento, en ese orden exacto', async () => {
    await cancel({ choice: 'REFUND', cashSource: 'CASH_DRAWER' });

    expect(calls).toEqual([
      ORDER_LOCK,
      'order.findUnique',
      'orderFulfillment.findMany',
      'storeCashSettings.findUnique',
      OPEN_SHIFT_LOCK,
      RELEASE_RESERVATIONS,
      'step: cancel fulfillments',
      'step: revoke digital grants',
      'step: restock',
      'step: mark cancelled',
      'step: local refundable',
      'orderRefund.create',
      'step: recalc',
      'orderEvent.create',
    ]);
    expect(refundData()).toMatchObject({ cashSource: 'CASH_DRAWER', cashShiftId: SHIFT_ID });
    expect(String(refundData().amount)).toBe('200');
    expectNoForUpdateOnCashRows();
  });

  it('el turno se bloquea antes de liberar reservas, devolver stock o marcar la orden', async () => {
    await cancel({ choice: 'REFUND', cashSource: 'CASH_DRAWER' });

    const shiftLock = calls.indexOf(OPEN_SHIFT_LOCK);
    expect(shiftLock).toBeGreaterThan(0);
    for (const write of [RELEASE_RESERVATIONS, 'step: cancel fulfillments', 'step: restock', 'step: mark cancelled', 'orderRefund.create']) {
      expect(calls.indexOf(write)).toBeGreaterThan(shiftLock);
    }
  });

  it('seña devuelta fuera de la caja: sin turno; la seña queda con cashSource OUTSIDE_DRAWER', async () => {
    await cancel({ choice: 'REFUND', cashSource: 'OUTSIDE_DRAWER' });

    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
    expect(refundData()).toMatchObject({ cashSource: 'OUTSIDE_DRAWER', cashShiftId: null });
  });

  it('seña devuelta sin cashSource (modo no "Sin cajas"): REFUND_CASH_SOURCE_REQUIRED antes de liberar o devolver nada', async () => {
    expect(await rejectionOf(cancel({ choice: 'REFUND' }))).toBe(CASH_REGISTERS_ERROR_MESSAGES.REFUND_CASH_SOURCE_REQUIRED);
    expect(calls).not.toContain(RELEASE_RESERVATIONS);
    expect(calls).not.toContain('step: restock');
    expect(calls).not.toContain('step: mark cancelled');
  });

  it('seña desde la caja sin turno: el empleado se rechaza antes de escribir; el dueño cancela con la seña "sin caja"', async () => {
    openShift = null;

    expect(await rejectionOf(cancel({ choice: 'REFUND', cashSource: 'CASH_DRAWER' }))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED_FOR_CASH);
    expect(calls).not.toContain('step: restock');

    await cancel({ choice: 'REFUND', cashSource: 'CASH_DRAWER' }, owner);
    expect(refundData()).toMatchObject({ cashSource: 'CASH_DRAWER', cashShiftId: null });
  });

  it('la seña se queda (KEEP): no se resuelve ningún medio ni se toca la caja', async () => {
    await cancel({ choice: 'KEEP', reason: 'Se perdió el pedido' });

    expect(calls).not.toContain('storeCashSettings.findUnique');
    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
    expect(calls).not.toContain('orderRefund.create');
  });

  it('"Sin cajas", tienda fuera de la bandera o sin actor: la seña se devuelve como siempre, con cashSource y cashShiftId null', async () => {
    cashMode = 'DISABLED';
    await cancel({ choice: 'REFUND', cashSource: 'CASH_DRAWER' });
    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
    expect(refundData()).toMatchObject({ cashSource: null, cashShiftId: null });

    cashMode = 'OPTIONAL';
    orderStoreId = REAL_STORE_ID;
    calls = [];
    await cancel({ choice: 'REFUND', cashSource: 'CASH_DRAWER' });
    expect(calls).not.toContain('storeCashSettings.findUnique');
    expect(refundData()).toMatchObject({ cashSource: null, cashShiftId: null });

    orderStoreId = STORE_ID;
    calls = [];
    await cancel({ choice: 'REFUND', cashSource: 'CASH_DRAWER' }, null);
    expect(calls).not.toContain('storeCashSettings.findUnique');
    expect(refundData()).toMatchObject({ cashSource: null, cashShiftId: null });
  });

  it('sin seña que decidir: no se resuelve nada de cajas ni se crea reembolso', async () => {
    localRefundable = 0;

    await cancel(undefined);

    expect(calls.some((call) => call.includes('cash_shifts'))).toBe(false);
    expect(calls).not.toContain('orderRefund.create');
  });
});
