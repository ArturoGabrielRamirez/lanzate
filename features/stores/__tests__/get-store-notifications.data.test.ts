/**
 * Unit tests for getStoreNotificationsData.
 *
 * Covers composition: it delegates batch alert itemization to
 * getStoreAlertItemsData (dismissal-aware, tested separately), resolves
 * openOrderCount and the event feed itself, and sums all three into
 * totalCount.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetStoreAlertItemsData = vi.fn();
const mockOrderCount = vi.fn();
const mockNotificationCount = vi.fn();
const mockNotificationFindMany = vi.fn();

vi.mock('@/features/stores/data/get-store-alert-items.data', () => ({
  getStoreAlertItemsData: (...args: unknown[]) => mockGetStoreAlertItemsData(...args),
}));

vi.mock('@/features/core', () => ({
  prisma: {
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
  mockGetStoreAlertItemsData.mockResolvedValue([]);
  mockOrderCount.mockResolvedValue(0);
  mockNotificationCount.mockResolvedValue(0);
  mockNotificationFindMany.mockResolvedValue([]);
});

describe('getStoreNotificationsData', () => {
  it('delegates alert itemization with storeId + userId', async () => {
    await getStoreNotificationsData(STORE_ID, USER_ID);

    expect(mockGetStoreAlertItemsData).toHaveBeenCalledWith(STORE_ID, USER_ID);
  });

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

  it('sums alertItems.length + openOrderCount + unreadEventCount into totalCount', async () => {
    mockGetStoreAlertItemsData.mockResolvedValue([
      { id: 'b1', alertType: 'NEAR_EXPIRY', productName: 'P1', batchCode: null, expiryDate: new Date(), quantity: 1 },
      { id: 'b2', alertType: 'EXPIRED', productName: 'P2', batchCode: null, expiryDate: new Date(), quantity: 1 },
    ]);
    mockOrderCount.mockResolvedValue(4);
    mockNotificationCount.mockResolvedValue(5);

    const result = await getStoreNotificationsData(STORE_ID, USER_ID);

    expect(result.alertItems).toHaveLength(2);
    expect(result.openOrderCount).toBe(4);
    expect(result.unreadEventCount).toBe(5);
    expect(result.totalCount).toBe(2 + 4 + 5);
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
