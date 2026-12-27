/**
 * Unit tests for resolveNotificationRecipientsData.
 *
 * Covers: owner-only resolution (no permission passed), fan-out to
 * employees matching a permission, and actor exclusion in both cases.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockStoreFindUnique = vi.fn();
const mockEmployeeFindMany = vi.fn();

vi.mock('@/features/core', () => ({
  prisma: {
    store: { findUnique: (...args: unknown[]) => mockStoreFindUnique(...args) },
    storeEmployee: { findMany: (...args: unknown[]) => mockEmployeeFindMany(...args) },
  },
}));

import { resolveNotificationRecipientsData } from '@/features/notifications/data/resolve-notification-recipients.data';

const STORE_ID = 'store-001';
const OWNER_ID = 'owner-001';

beforeEach(() => {
  vi.clearAllMocks();
  mockStoreFindUnique.mockResolvedValue({ ownerId: OWNER_ID, name: 'Mi Tienda', subdomain: 'mi-tienda' });
  mockEmployeeFindMany.mockResolvedValue([]);
});

describe('resolveNotificationRecipientsData', () => {
  it('returns only the owner when no permission is requested', async () => {
    const result = await resolveNotificationRecipientsData(STORE_ID);

    expect(result).toEqual({ recipients: [OWNER_ID], storeName: 'Mi Tienda', storeSubdomain: 'mi-tienda' });
    expect(mockEmployeeFindMany).not.toHaveBeenCalled();
  });

  it('fans out to the owner plus employees matching the permission', async () => {
    mockEmployeeFindMany.mockResolvedValue([{ userId: 'emp-1' }, { userId: 'emp-2' }]);

    const result = await resolveNotificationRecipientsData(STORE_ID, { permission: 'can_update_orders' });

    expect(result?.recipients.sort()).toEqual([OWNER_ID, 'emp-1', 'emp-2'].sort());
    expect(mockEmployeeFindMany).toHaveBeenCalledWith({
      where: { storeId: STORE_ID, is_active: true, can_update_orders: true },
      select: { userId: true },
    });
  });

  it('excludes the acting user from the recipient list', async () => {
    mockEmployeeFindMany.mockResolvedValue([{ userId: 'emp-1' }]);

    const result = await resolveNotificationRecipientsData(STORE_ID, {
      permission: 'can_update_orders',
      excludeUserId: 'emp-1',
    });

    expect(result?.recipients).toEqual([OWNER_ID]);
  });

  it('excludes the owner when the owner is the actor, even with no other recipients', async () => {
    const result = await resolveNotificationRecipientsData(STORE_ID, { excludeUserId: OWNER_ID });

    expect(result?.recipients).toEqual([]);
  });

  it('returns null when the store does not exist', async () => {
    mockStoreFindUnique.mockResolvedValue(null);

    const result = await resolveNotificationRecipientsData(STORE_ID);

    expect(result).toBeNull();
  });
});
