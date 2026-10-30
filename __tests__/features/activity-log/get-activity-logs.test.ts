/**
 * Activity Log Data & Action Tests (Task Group 2)
 *
 * Focused tests for:
 * 1. getActivityLogsData applies entityType filter when provided
 * 2. getActivityLogsData applies dateFrom / dateTo filter when provided
 * 3. getActivityLogsData passes take and cursor through to prisma
 * 4. getActivityLogsAction returns an error when called without authentication
 *
 * NOTE ON TEST ISOLATION: This file sets requireAuth to throw (unauthenticated).
 * It must NOT be run in the same bun process as activity-log-ui.test.tsx, because
 * that file mocks @/features/activity-log/actions (barrel), which causes bun to
 * intercept the specific action file import used by the auth test. Run this file
 * alongside the wiring tests and gap tests; run activity-log-ui.test.tsx separately.
 *
 * All external dependencies are mocked — no real DB connections required.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

// ─── Mock prisma before any imports that use it ──────────────────────────────

const mockFindMany = mock(async () => [] as unknown[]);
const mockCount = mock(async () => 0);

mock.module('@/lib/prisma', () => ({
  prisma: {
    activityLog: {
      findMany: mockFindMany,
      count: mockCount,
    },
  },
}));

// ─── Entity names are looked up in other tables; these tests are about the query, not the names ───
mock.module('@/features/activity-log/data/attach-entity-names.data', () => ({
  attachEntityNamesData: async (items: unknown[]) => items,
}));

// ─── Mock requireAuth to throw — simulates unauthenticated session ────────────
mock.module('@/features/auth/utils', () => ({
  requireAuth: mock(async () => {
    throw new Error('Not authenticated');
  }),
}));

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('getActivityLogsData – entityType filter', () => {
  beforeEach(() => {
    mockFindMany.mockClear();
    mockFindMany.mockResolvedValue([]);
  });

  it('should include entityType in the where clause when entityType is a non-empty string', async () => {
    const { getActivityLogsData } = await import(
      '@/features/activity-log/data/get-activity-logs.data'
    );

    await getActivityLogsData({
      storeId: 'store-abc',
      entityType: 'ORDER',
      page: 1, pageSize: 25,
    });

    expect(mockFindMany).toHaveBeenCalledTimes(1);

    const callArgs = mockFindMany.mock.calls[0] as unknown as [{ where: Record<string, unknown> }];
    expect(callArgs[0].where).toMatchObject({ entityType: 'ORDER' });
  });

  it('should NOT include entityType in the where clause when entityType is an empty string', async () => {
    const { getActivityLogsData } = await import(
      '@/features/activity-log/data/get-activity-logs.data'
    );

    await getActivityLogsData({
      storeId: 'store-abc',
      entityType: '',
      page: 1, pageSize: 25,
    });

    const callArgs = mockFindMany.mock.calls[0] as unknown as [{ where: Record<string, unknown> }];
    expect(callArgs[0].where).not.toHaveProperty('entityType');
  });
});

describe('getActivityLogsData – date range filter', () => {
  beforeEach(() => {
    mockFindMany.mockClear();
    mockFindMany.mockResolvedValue([]);
  });

  it('should include gte and lte in createdAt when both dateFrom and dateTo are provided', async () => {
    const { getActivityLogsData } = await import(
      '@/features/activity-log/data/get-activity-logs.data'
    );

    await getActivityLogsData({
      storeId: 'store-abc',
      dateFrom: '2024-01-01',
      dateTo: '2024-01-31',
      page: 1, pageSize: 25,
    });

    const callArgs = mockFindMany.mock.calls[0] as unknown as [
      { where: { createdAt?: { gte?: Date; lte?: Date } } },
    ];

    expect(callArgs[0].where.createdAt).toBeDefined();
    expect(callArgs[0].where.createdAt?.gte).toEqual(new Date('2024-01-01'));
    expect(callArgs[0].where.createdAt?.lte).toEqual(new Date('2024-01-31'));
  });

  it('should include only gte when only dateFrom is provided', async () => {
    const { getActivityLogsData } = await import(
      '@/features/activity-log/data/get-activity-logs.data'
    );

    await getActivityLogsData({
      storeId: 'store-abc',
      dateFrom: '2024-06-01',
      page: 1, pageSize: 25,
    });

    const callArgs = mockFindMany.mock.calls[0] as unknown as [
      { where: { createdAt?: { gte?: Date; lte?: Date } } },
    ];

    expect(callArgs[0].where.createdAt?.gte).toEqual(new Date('2024-06-01'));
    expect(callArgs[0].where.createdAt?.lte).toBeUndefined();
  });
});

describe('getActivityLogsData – cursor pagination', () => {
  beforeEach(() => {
    mockFindMany.mockClear();
    mockFindMany.mockResolvedValue([]);
  });

  it('should pass skip = 10 and take = 10 when requesting page 2 with pageSize 10', async () => {
    const { getActivityLogsData } = await import(
      '@/features/activity-log/data/get-activity-logs.data'
    );

    await getActivityLogsData({
      storeId: 'store-abc',
      page: 2, pageSize: 10,
    });

    const callArgs = mockFindMany.mock.calls[0] as unknown as [
      { take: number; skip: number },
    ];

    expect(callArgs[0].take).toBe(10); // pageSize
    expect(callArgs[0].skip).toBe(10); // (page - 1) * pageSize
  });

  it('should return entries and a numeric total when results are returned', async () => {
    // Return exactly 5 items (less than limit of 25) — no next page
    const fakeItems = Array.from({ length: 5 }, (_, i) => ({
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
      page: 1, pageSize: 25,
    });

    expect(typeof result.total).toBe('number');
    expect(result.entries).toHaveLength(5);
  });
});

describe('getActivityLogsAction – authentication required', () => {
  it('should return hasError: true when called without authentication', async () => {
    // requireAuth mock already throws — this verifies actionWrapper catches it
    const { getActivityLogsAction } = await import(
      '@/features/activity-log/actions/get-activity-logs.action'
    );

    const result = await getActivityLogsAction({
      storeId: 'store-abc',
      page: 1, pageSize: 25,
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
  });
});
