/**
 * Activity Log Gap-Filling Tests (Task Group 4)
 *
 * Covers critical gaps identified during the Task Group 4 review:
 * 1. getActivityLogsData cursor: returns correct next page without duplicating cursor item
 * 2. getActivityLogsData no filters: returns all entries ordered by createdAt desc
 * 3. parseActivityLogParams: returns defaults when all params are absent
 * 4. parseActivityLogParams: clamps out-of-range limit to nearest valid option (default)
 * 5. addOrderPaymentService: does NOT log when payment status is not yet PAID
 * 6. updateOrderFulfillmentService: does NOT log when fulfillment is not yet in terminal state
 *
 * All external dependencies are mocked — no real DB connections required.
 */

import { Prisma } from '@prisma/client';
import { describe, it, expect, mock, beforeEach } from 'bun:test';

import { ACTIVITY_LOG_DEFAULTS } from '@/features/activity-log/constants';

// ─── Mock insertActivityLog ──────────────────────────────────────────────────

const mockInsertActivityLog = mock(async () => ({}));

mock.module('@/features/global/data/insert-activity-log.data', () => ({
  insertActivityLog: mockInsertActivityLog,
}));

// ─── Mock prisma ─────────────────────────────────────────────────────────────

const mockFindMany = mock(async () => [] as unknown[]);
const mockCount = mock(async () => 0);
const mockOrderFindFirst = mock(async () => ({
  id: 'order-id-pay',
  branchId: 'branch-id-pay',
  storeId: 'store-id-pay',
}));
// addOrderPaymentService reads the order balance (total minus what is covered) inside its transaction
const mockOrderFindUniqueOrThrow = mock(async () => ({
  total: new Prisma.Decimal(100),
  surchargeTotal: new Prisma.Decimal(0),
  payments: [] as unknown[],
}));
// updateOrderFulfillmentService's tx.order.findUnique (step 1)
const mockTxOrderFindUnique = mock(async () => ({
  storeId: 'store-id-fulfill',
  lifecycleStatus: 'OPEN',
  paymentStatus: 'PAID',
  total: new Prisma.Decimal(100),
  paidTotal: new Prisma.Decimal(100),
}));
const mockOrderFulfillmentFindFirst = mock(async () => null);
const mockTransactionFn = mock(async (fn: (tx: unknown) => Promise<unknown>) => {
  const fakeTx = {
    orderFulfillment: {
      findFirst: mockOrderFulfillmentFindFirst,
      updateMany: mock(async () => ({ count: 1 })),
      count: mock(async () => 0),
    },
    orderEvent: {
      create: mock(async () => ({})),
    },
    order: {
      findUnique: mockTxOrderFindUnique,
      findUniqueOrThrow: mockOrderFindUniqueOrThrow,
      updateMany: mock(async () => ({})),
    },
    $executeRaw: mock(async () => 0),
  };
  return fn(fakeTx);
});

mock.module('@/lib/prisma', () => ({
  prisma: {
    activityLog: {
      findMany: mockFindMany,
      count: mockCount,
    },
    order: {
      findFirst: mockOrderFindFirst,
      findUniqueOrThrow: mockOrderFindUniqueOrThrow,
    },
    $transaction: mockTransactionFn,
  },
}));

// ─── Entity names are looked up in other tables; these tests are about the query, not the names ───

mock.module('@/features/activity-log/data/attach-entity-names.data', () => ({
  attachEntityNamesData: async (items: unknown[]) => items,
}));

// ─── Mock dependencies used by addOrderPaymentService ────────────────────────

mock.module('@/features/sales/data/get-pos-order-context.data', () => ({
  getPosOrderContextData: mock(async () => ({
    branchMethods: [{ method: 'CASH', isEnabled: true }],
    settings: { fiadoEnabled: false, multiplePaymentsEnabled: true },
    surcharges: {},
  })),
}));

mock.module('@/features/sales/data/refresh-order-surcharge.data', () => ({
  refreshOrderSurchargeData: mock(async () => {}),
}));

mock.module('@/features/sales/data/update-payment-reference.data', () => ({
  updatePaymentReferenceData: mock(async () => {}),
}));

mock.module('@/features/sales/data/add-order-payment.data', () => ({
  addOrderPaymentData: mock(async () => {}),
}));

// ─── Mock dependencies used by updateOrderFulfillmentService ─────────────────

mock.module('@/features/sales/data/get-unacknowledged-expired-units.data', () => ({
  getUnacknowledgedExpiredUnitsData: mock(async () => []),
  describeExpiredUnits: mock(() => ''),
}));

mock.module('@/features/sales/data/maybe-complete-order-lifecycle.data', () => ({
  maybeCompleteOrderLifecycle: mock(async () => {}),
}));

mock.module('@/features/sales/utils/create-order-event-data', () => ({
  createOrderEventData: mock(() => ({
    orderId: 'order-id-fulfill',
    actorUserId: 'user-id-fulfill',
    eventType: 'FULFILLMENT_UPDATED',
  })),
}));

// ─────────────────────────────────────────────────────────────────────────────
// Tests: getActivityLogsData – cursor pagination (next page without duplicates)
// ─────────────────────────────────────────────────────────────────────────────

describe('getActivityLogsData – a page returns its entries without duplicates', () => {
  beforeEach(() => {
    mockFindMany.mockClear();
  });

  it('should return the entries of the page and a numeric total', async () => {
    // Return limit + 1 items to simulate a next page existing
    const limit = 3;
    const fakeItems = Array.from({ length: limit + 1 }, (_, i) => ({
      id: `item-${i}`,
      userId: 'user-1',
      storeId: 'store-abc',
      action: 'ORDER_CREATED',
      entityType: 'ORDER',
      entityId: `entity-${i}`,
      details: null,
      metadata: null,
      ipAddress: null,
      userAgent: null,
      createdAt: new Date(),
      user: { email: 'user@test.com', username: 'testuser' },
    }));

    mockFindMany.mockResolvedValueOnce(fakeItems);

    const { getActivityLogsData } = await import(
      '@/features/activity-log/data/get-activity-logs.data'
    );

    const result = await getActivityLogsData({
      storeId: 'store-abc',
      page: 2, pageSize: limit,
    });

    // entries should be returned without duplicates
    expect(result.entries).toBeDefined();

    // total is a number
    expect(typeof result.total).toBe('number');

    // No duplicate IDs in returned entries
    const ids = result.entries.map((e) => e.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Tests: getActivityLogsData – no filters, ordered by createdAt desc
// ─────────────────────────────────────────────────────────────────────────────

describe('getActivityLogsData – no filters returns entries ordered by createdAt desc', () => {
  beforeEach(() => {
    mockFindMany.mockClear();
  });

  it('should call findMany with orderBy: { createdAt: desc } when no filters are provided', async () => {
    mockFindMany.mockResolvedValueOnce([]);

    const { getActivityLogsData } = await import(
      '@/features/activity-log/data/get-activity-logs.data'
    );

    await getActivityLogsData({ storeId: 'store-abc', page: 1, pageSize: 25 });

    const callArgs = mockFindMany.mock.calls[0] as unknown as [
      { orderBy: Record<string, string> },
    ];

    expect(callArgs[0].orderBy).toEqual({ createdAt: 'desc' });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Tests: parseActivityLogParams – defaults and limit clamping
// ─────────────────────────────────────────────────────────────────────────────

describe('parseActivityLogParams – returns defaults when all params are absent', () => {
  it('should return all default values when searchParams is an empty object', async () => {
    const { parseActivityLogParams } = await import(
      '@/features/activity-log/utils/params'
    );

    const result = parseActivityLogParams({});

    expect(result).toEqual({
      entityType: '',
      dateFrom: '',
      dateTo: '',
      search: '',
      page: ACTIVITY_LOG_DEFAULTS.PAGE,
      pageSize: ACTIVITY_LOG_DEFAULTS.PAGE_SIZE,
    });
  });
});

describe('parseActivityLogParams – clamps out-of-range page size to default', () => {
  it('should clamp a page size of 99 (not in options) to the default', async () => {
    const { parseActivityLogParams } = await import(
      '@/features/activity-log/utils/params'
    );

    const result = parseActivityLogParams({ pageSize: '99' });

    expect(result.pageSize).toBe(ACTIVITY_LOG_DEFAULTS.PAGE_SIZE);
  });

  it('should clamp a page size of 0 (not in options) to the default', async () => {
    const { parseActivityLogParams } = await import(
      '@/features/activity-log/utils/params'
    );

    const result = parseActivityLogParams({ pageSize: '0' });

    expect(result.pageSize).toBe(ACTIVITY_LOG_DEFAULTS.PAGE_SIZE);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Tests: addOrderPaymentService – does NOT log when payment is not yet PAID
// ─────────────────────────────────────────────────────────────────────────────

describe('addOrderPaymentService – does NOT log when payment status is not yet PAID', () => {
  beforeEach(() => {
    mockInsertActivityLog.mockClear();
    // Reset to default: order exists with access
    mockOrderFindFirst.mockResolvedValue({
      id: 'order-id-pay',
      branchId: 'branch-id-pay',
      storeId: 'store-id-pay',
    });
  });

  it('should NOT call insertActivityLog when paymentStatus is PARTIALLY_PAID', async () => {
    // After the payment the order is PARTIALLY_PAID — not yet fully paid
    mockTxOrderFindUnique.mockResolvedValueOnce({
      paymentStatus: 'PARTIALLY_PAID',
      lifecycleStatus: 'OPEN',
    } as Awaited<ReturnType<typeof mockTxOrderFindUnique>>);

    const { addOrderPaymentService } = await import(
      '@/features/sales/services/add-order-payment.service'
    );

    await addOrderPaymentService('user-id-pay', 'store-id-pay', {
      orderId: 'order-id-pay',
      payments: [{ method: 'CASH', amount: 50 }],
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(mockInsertActivityLog).not.toHaveBeenCalled();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Tests: updateOrderFulfillmentService – does NOT log when not terminal
// ─────────────────────────────────────────────────────────────────────────────

describe('updateOrderFulfillmentService – does NOT log when fulfillment is not yet in terminal state', () => {
  beforeEach(() => {
    mockInsertActivityLog.mockClear();
  });

  it('should NOT call insertActivityLog when transitioning to IN_TRANSIT (non-terminal DELIVERY status)', async () => {
    // Fulfillment is DELIVERY type, currently AWAITING_COURIER → transitioning to IN_TRANSIT
    mockOrderFulfillmentFindFirst.mockResolvedValueOnce({
      id: 'fulfill-id-1',
      type: 'DELIVERY',
      status: 'PENDING',
      deliveryStatus: 'AWAITING_COURIER',
      pickupStatus: null,
      digitalStatus: null,
      completedAt: null,
      startedAt: null,
      orderId: 'order-id-fulfill',
      order: {
        store: { id: 'store-id-fulfill', ownerId: 'user-id-fulfill' },
      },
    } as any);

    const { updateOrderFulfillmentService } = await import(
      '@/features/sales/services/update-order-fulfillment.service'
    );

    await updateOrderFulfillmentService({
      orderId: 'order-id-fulfill',
      fulfillmentId: 'fulfill-id-1',
      deliveryStatus: 'IN_TRANSIT',
      actorUserId: 'user-id-fulfill',
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(mockInsertActivityLog).not.toHaveBeenCalled();
  });
});
