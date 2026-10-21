/**
 * Unit tests for getStoreAlertItemsData.
 *
 * Covers the two properties that matter about the dismissal design:
 * dismissing one alertType for a batch never hides a different alertType
 * on that same batch (severity escalation keeps working), and exclusion
 * is scoped by userId, not just storeId.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockAlertSettingsFindUnique = vi.fn();
const mockDismissalFindMany = vi.fn();
const mockBatchFindMany = vi.fn();

vi.mock('@/features/core', () => ({
  prisma: {
    storeAlertSettings: { findUnique: (...args: unknown[]) => mockAlertSettingsFindUnique(...args) },
    storeAlertDismissal: { findMany: (...args: unknown[]) => mockDismissalFindMany(...args) },
    productBatch: { findMany: (...args: unknown[]) => mockBatchFindMany(...args) },
  },
}));

import { getStoreAlertItemsData } from '@/features/stores/data/get-store-alert-items.data';

const STORE_ID = 'store-001';
const USER_ID = 'user-001';
const BATCH_ID = 'batch-001';

function batchRow(overrides: Partial<{ id: string; batchCode: string | null; quantity: number; expiryDate: Date; product: { name: string } }> = {}) {
  return {
    id: BATCH_ID,
    batchCode: 'L-1',
    quantity: 5,
    expiryDate: new Date(),
    product: { name: 'Leche' },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockAlertSettingsFindUnique.mockResolvedValue(null);
  mockDismissalFindMany.mockResolvedValue([]);
  mockBatchFindMany.mockResolvedValue([]);
});

describe('getStoreAlertItemsData', () => {
  it('excludes only the dismissed (batchId, alertType) pair, not the whole batch', async () => {
    // Same batch matches both EXPIRED and PENDING_CREDIT queries (the 1st and 2nd findMany calls).
    mockBatchFindMany
      .mockResolvedValueOnce([batchRow()]) // expired
      .mockResolvedValueOnce([batchRow()]) // pendingCredit
      .mockResolvedValueOnce([]); // nearExpiry
    mockDismissalFindMany.mockResolvedValue([{ batchId: BATCH_ID, alertType: 'EXPIRED' }]);

    const items = await getStoreAlertItemsData(STORE_ID, USER_ID);

    expect(items).toHaveLength(1);
    expect(items[0].alertType).toBe('PENDING_CREDIT');
  });

  it('does not suppress EXPIRED when only NEAR_EXPIRY was dismissed for that batch (severity escalation)', async () => {
    mockBatchFindMany
      .mockResolvedValueOnce([batchRow()]) // expired — now matches, after the batch expired
      .mockResolvedValueOnce([]) // pendingCredit
      .mockResolvedValueOnce([]); // nearExpiry — no longer matches, batch isn't "near" anymore, it's expired
    mockDismissalFindMany.mockResolvedValue([{ batchId: BATCH_ID, alertType: 'NEAR_EXPIRY' }]);

    const items = await getStoreAlertItemsData(STORE_ID, USER_ID);

    expect(items).toHaveLength(1);
    expect(items[0].alertType).toBe('EXPIRED');
  });

  it('scopes dismissal exclusion by userId', async () => {
    await getStoreAlertItemsData(STORE_ID, USER_ID);

    expect(mockDismissalFindMany).toHaveBeenCalledWith({
      where: { userId: USER_ID, storeId: STORE_ID },
      select: { batchId: true, alertType: true },
    });
  });

  it('a batch matching two alert types with nothing dismissed appears twice', async () => {
    mockBatchFindMany
      .mockResolvedValueOnce([]) // expired
      .mockResolvedValueOnce([batchRow()]) // pendingCredit
      .mockResolvedValueOnce([batchRow()]); // nearExpiry

    const items = await getStoreAlertItemsData(STORE_ID, USER_ID);

    expect(items).toHaveLength(2);
    expect(items.map((i) => i.alertType).sort()).toEqual(['NEAR_EXPIRY', 'PENDING_CREDIT']);
  });
});
