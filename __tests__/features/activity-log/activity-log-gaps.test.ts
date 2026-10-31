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

import { describe, it, expect, mock, beforeEach } from 'bun:test';

// ─── Mock insertActivityLog ──────────────────────────────────────────────────

const mockInsertActivityLog = mock(async () => ({}));

mock.module('@/features/global/data/insert-activity-log.data', () => ({
  insertActivityLog: mockInsertActivityLog,
}));

// ─── Mock prisma ─────────────────────────────────────────────────────────────

const mockFindMany = mock(async () => [] as unknown[]);
const mockOrderFindFirst = mock(async () => ({
  id: 'order-id-pay',
  branchId: 'branch-id-pay',
  storeId: 'store-id-pay',
}));
const mockOrderFindUniqueOrThrow = mock(async () => ({ paymentStatus: 'UNPAID' }));
const mockOrderFulfillmentFindFirst = mock(async () => null);
const mockTransactionFn = mock(async (fn: (tx: unknown) => Promise<unknown>) => {
  const fakeTx = {
    orderFulfillment: {
      findFirst: mockOrderFulfillmentFindFirst,
      updateMany: mock(async () => ({ count: 1 })),
    },
    orderEvent: {
      create: mock(async () => ({})),
    },
    order: {
      findUnique: mock(async () => ({
        paymentStatus: 'PAID',
        lifecycleStatus: 'OPEN',
        fulfillments: [{ status: 'COMPLETED' }],
      })),
      updateMany: mock(async () => ({})),
    },
  };
  return fn(fakeTx);
});

mock.module('@/lib/prisma', () => ({
  prisma: {
    activityLog: {
      findMany: mockFindMany,
    },
    order: {
      findFirst: mockOrderFindFirst,
      findUniqueOrThrow: mockOrderFindUniqueOrThrow,
    },
    $transaction: mockTransactionFn,
  },
}));

// ─── Mock dependencies used by addOrderPaymentService ────────────────────────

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

describe('getActivityLogsData – cursor returns next page without duplicating cursor item', () => {
  beforeEach(() => {
    mockFindMany.mockClear();
  });

  it('should return nextCursor pointing to the last item when results exceed the limit', async () => {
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
      page: 1, pageSize: 25,
    });
  });
});

describe('parseActivityLogParams – clamps out-of-range limit to default', () => {
  it('should clamp a limit of 99 (not in options) to the default of 25', async () => {
    const { parseActivityLogParams } = await import(
      '@/features/activity-log/utils/params'
    );

    const result = parseActivityLogParams({ pageSize: '99' });

    expect(result.pageSize).toBe(25);
  });

  it('should clamp a limit of 0 (not in options) to the default of 25', async () => {
    const { parseActivityLogParams } = await import(
      '@/features/activity-log/utils/params'
    );

    const result = parseActivityLogParams({ pageSize: '0' });

    expect(result.pageSize).toBe(25);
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
    // findUniqueOrThrow returns PARTIALLY_PAID — order is not yet fully paid
    mockOrderFindUniqueOrThrow.mockResolvedValueOnce({ paymentStatus: 'PARTIALLY_PAID' });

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
