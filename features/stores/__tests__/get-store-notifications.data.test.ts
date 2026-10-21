/**
 * Unit tests for getStoreNotificationsData.
 *
 * Covers the extension that adds unreadEventCount/recentEvents (real
 * Notification rows, scoped to storeId + the viewing userId) alongside
 * the 4 pre-existing live-computed gauges, and confirms totalCount now
 * sums all 5 terms.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockAlertSettingsFindUnique = vi.fn();
const mockBatchCount = vi.fn();
const mockOrderCount = vi.fn();
const mockNotificationCount = vi.fn();
const mockNotificationFindMany = vi.fn();

vi.mock('@/features/core', () => ({
  prisma: {
    storeAlertSettings: { findUnique: (...args: unknown[]) => mockAlertSettingsFindUnique(...args) },
    productBatch: { count: (...args: unknown[]) => mockBatchCount(...args) },
    order: { count: (...args: unknown[]) => mockOrderCount(...args) },
    notification: {
      count: (...args: unknown[]) => mockNotificationCount(...args),
      findMany: (...args: unknown[]) => mockNotificationFindMany(...args),
    },
  },
}));

import { getStoreNotificationsData } from '@/features/stores/data/get-store-notifications.data';

const STORE_ID = 'store-001';
const USER_ID = 'user-001';

beforeEach(() => {
  vi.clearAllMocks();
  mockAlertSettingsFindUnique.mockResolvedValue(null);
  mockBatchCount.mockResolvedValue(0);
  mockOrderCount.mockResolvedValue(0);
  mockNotificationCount.mockResolvedValue(0);
  mockNotificationFindMany.mockResolvedValue([]);
});

describe('getStoreNotificationsData', () => {
  it('scopes the event queries by storeId AND userId, not just storeId', async () => {
    await getStoreNotificationsData(STORE_ID, USER_ID);

    expect(mockNotificationCount).toHaveBeenCalledWith({
      where: { userId: USER_ID, storeId: STORE_ID, readAt: null },
    });
    expect(mockNotificationFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: USER_ID, storeId: STORE_ID },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    );
  });

  it('sums all 5 terms (4 gauges + unreadEventCount) into totalCount', async () => {
    mockBatchCount
      .mockResolvedValueOnce(2) // nearExpiryCount
      .mockResolvedValueOnce(1) // expiredCount
      .mockResolvedValueOnce(3); // pendingCreditCount
    mockOrderCount.mockResolvedValue(4); // openOrderCount
    mockNotificationCount.mockResolvedValue(5); // unreadEventCount

    const result = await getStoreNotificationsData(STORE_ID, USER_ID);

    expect(result.nearExpiryCount).toBe(2);
    expect(result.expiredCount).toBe(1);
    expect(result.pendingCreditCount).toBe(3);
    expect(result.openOrderCount).toBe(4);
    expect(result.unreadEventCount).toBe(5);
    expect(result.totalCount).toBe(2 + 1 + 3 + 4 + 5);
  });

  it('maps recentEvents rows into NotificationItem shape', async () => {
    const createdAt = new Date('2026-01-01T00:00:00.000Z');
    mockNotificationFindMany.mockResolvedValue([
      { id: 'n1', type: 'ORDER_RECEIVED', payload: { orderNumber: '42' }, storeId: STORE_ID, createdAt, readAt: null },
    ]);

    const result = await getStoreNotificationsData(STORE_ID, USER_ID);

    expect(result.recentEvents).toEqual([
      { id: 'n1', type: 'ORDER_RECEIVED', payload: { orderNumber: '42' }, storeId: STORE_ID, createdAt, readAt: null },
    ]);
  });
});
