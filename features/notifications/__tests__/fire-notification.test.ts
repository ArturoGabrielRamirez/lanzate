/**
 * Unit tests for fireNotification / fireNotificationTo.
 *
 * fireNotification fans out via resolveNotificationRecipientsData and
 * injects storeId/storeName into the payload automatically.
 * fireNotificationTo is the direct-recipient path used for
 * BATCH_ADJUSTMENT_APPROVED, where the recipient is specifically
 * BatchAdjustment.reportedById — not resolved by owner/permission.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCreateNotificationData = vi.fn().mockResolvedValue(undefined);
const mockCreateNotificationEntriesData = vi.fn().mockResolvedValue(undefined);
const mockResolveNotificationRecipientsData = vi.fn();

vi.mock('@/features/notifications/data/create-notification.data', () => ({
  createNotificationData: (...args: unknown[]) => mockCreateNotificationData(...args),
  createNotificationEntriesData: (...args: unknown[]) => mockCreateNotificationEntriesData(...args),
}));

vi.mock('@/features/notifications/data/resolve-notification-recipients.data', () => ({
  resolveNotificationRecipientsData: (...args: unknown[]) => mockResolveNotificationRecipientsData(...args),
}));

import { fireNotification, fireNotificationTo } from '@/features/notifications/utils/fire-notification';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('fireNotificationTo', () => {
  it('creates a single notification for the given recipient, bypassing recipient resolution', async () => {
    fireNotificationTo('reporter-001', 'BATCH_ADJUSTMENT_APPROVED', { adjustmentId: 'adj-1' }, 'store-001');
    await flush();

    expect(mockCreateNotificationData).toHaveBeenCalledWith(
      'reporter-001',
      'BATCH_ADJUSTMENT_APPROVED',
      { adjustmentId: 'adj-1' },
      'store-001',
    );
    expect(mockResolveNotificationRecipientsData).not.toHaveBeenCalled();
  });
});

describe('fireNotification', () => {
  it('resolves recipients and injects storeId/storeName into the payload', async () => {
    mockResolveNotificationRecipientsData.mockResolvedValue({
      recipients: ['owner-001', 'emp-1'],
      storeName: 'Mi Tienda',
      storeSubdomain: 'mi-tienda',
    });

    fireNotification({
      storeId: 'store-001',
      type: 'ORDER_RECEIVED',
      payload: { orderId: 'order-1', orderNumber: '42' },
      permission: 'can_update_orders',
      excludeUserId: 'actor-001',
    });
    await flush();

    expect(mockResolveNotificationRecipientsData).toHaveBeenCalledWith('store-001', {
      permission: 'can_update_orders',
      excludeUserId: 'actor-001',
    });
    expect(mockCreateNotificationEntriesData).toHaveBeenCalledWith(
      ['owner-001', 'emp-1'],
      'ORDER_RECEIVED',
      { storeId: 'store-001', storeName: 'Mi Tienda', storeSubdomain: 'mi-tienda', orderId: 'order-1', orderNumber: '42' },
      'store-001',
    );
  });

  it('does not create any notification when the store cannot be resolved', async () => {
    mockResolveNotificationRecipientsData.mockResolvedValue(null);

    fireNotification({ storeId: 'missing-store', type: 'PRODUCT_CREATED', payload: {} });
    await flush();

    expect(mockCreateNotificationEntriesData).not.toHaveBeenCalled();
  });
});
