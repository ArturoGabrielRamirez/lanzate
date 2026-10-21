/**
 * Unit test for upsertStoreAlertDismissalData — confirms the composite
 * unique key (userId, batchId, alertType) used by the upsert.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockUpsert = vi.fn().mockResolvedValue(undefined);

vi.mock('@/features/core', () => ({
  prisma: {
    storeAlertDismissal: { upsert: (...args: unknown[]) => mockUpsert(...args) },
  },
}));

import { upsertStoreAlertDismissalData } from '@/features/stores/data/dismiss-store-alert.data';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('upsertStoreAlertDismissalData', () => {
  it('upserts keyed by (userId, batchId, alertType)', async () => {
    await upsertStoreAlertDismissalData('store-001', 'user-001', 'batch-001', 'NEAR_EXPIRY');

    expect(mockUpsert).toHaveBeenCalledWith({
      where: { userId_batchId_alertType: { userId: 'user-001', batchId: 'batch-001', alertType: 'NEAR_EXPIRY' } },
      create: { userId: 'user-001', storeId: 'store-001', batchId: 'batch-001', alertType: 'NEAR_EXPIRY' },
      update: { dismissedAt: expect.any(Date) },
    });
  });
});
