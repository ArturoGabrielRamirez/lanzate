/**
 * Unit tests for getStoreAlertItemsData.
 *
 * Threshold/override resolution now lives in classifyStoreBatchAlertsService
 * (tested separately) — this file mocks that service and focuses on what's
 * genuinely this function's own job: merging expired/pendingCredit/nearExpiry
 * into StoreAlertItem[], excluding dismissed (batchId, alertType) pairs, and
 * the severity-escalation property (dismissing one alertType never hides a
 * different alertType on the same batch).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockClassifyStoreBatchAlertsService = vi.fn();
const mockDismissalFindMany = vi.fn();
const mockBatchFindMany = vi.fn();

vi.mock('@/features/product-expiry/services/classify-store-batch-alerts.service', () => ({
  classifyStoreBatchAlertsService: (...args: unknown[]) => mockClassifyStoreBatchAlertsService(...args),
}));

vi.mock('@/features/core', () => ({
  prisma: {
    storeAlertDismissal: { findMany: (...args: unknown[]) => mockDismissalFindMany(...args) },
    productBatch: { findMany: (...args: unknown[]) => mockBatchFindMany(...args) },
  },
}));

import { getStoreAlertItemsData } from '@/features/stores/data/get-store-alert-items.data';

const STORE_ID = 'store-001';
const USER_ID = 'user-001';
const BATCH_ID = 'batch-001';

function classifiedBatch(overrides: Partial<{ id: string; batchCode: string | null; quantity: number; expiryDate: Date; productName: string }> = {}) {
  return { id: BATCH_ID, batchCode: 'L-1', quantity: 5, expiryDate: new Date(), productName: 'Coca', ...overrides };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockClassifyStoreBatchAlertsService.mockResolvedValue({ expired: [], nearExpiry: [] });
  mockDismissalFindMany.mockResolvedValue([]);
  mockBatchFindMany.mockResolvedValue([]);
});

describe('getStoreAlertItemsData', () => {
  it('delegates near-expiry/expired classification to classifyStoreBatchAlertsService', async () => {
    await getStoreAlertItemsData(STORE_ID, USER_ID);

    expect(mockClassifyStoreBatchAlertsService).toHaveBeenCalledWith(STORE_ID);
  });

  it('excludes only the dismissed (batchId, alertType) pair, not the whole batch', async () => {
    mockClassifyStoreBatchAlertsService.mockResolvedValue({ expired: [classifiedBatch()], nearExpiry: [] });
    mockBatchFindMany.mockResolvedValue([{ ...classifiedBatch(), product: { name: 'Coca' } }]); // pendingCredit
    mockDismissalFindMany.mockResolvedValue([{ batchId: BATCH_ID, alertType: 'EXPIRED' }]);

    const items = await getStoreAlertItemsData(STORE_ID, USER_ID);

    expect(items).toHaveLength(1);
    expect(items[0].alertType).toBe('PENDING_CREDIT');
  });

  it('does not suppress EXPIRED when only NEAR_EXPIRY was dismissed for that batch (severity escalation)', async () => {
    mockClassifyStoreBatchAlertsService.mockResolvedValue({ expired: [classifiedBatch()], nearExpiry: [] });
    mockDismissalFindMany.mockResolvedValue([{ batchId: BATCH_ID, alertType: 'NEAR_EXPIRY' }]);

    const items = await getStoreAlertItemsData(STORE_ID, USER_ID);

    expect(items).toHaveLength(1);
    expect(items[0].alertType).toBe('EXPIRED');
  });

  it('a batch matching two alert types with nothing dismissed appears twice', async () => {
    mockClassifyStoreBatchAlertsService.mockResolvedValue({ expired: [], nearExpiry: [classifiedBatch()] });
    mockBatchFindMany.mockResolvedValue([{ ...classifiedBatch(), product: { name: 'Coca' } }]);

    const items = await getStoreAlertItemsData(STORE_ID, USER_ID);

    expect(items).toHaveLength(2);
    expect(items.map((i) => i.alertType).sort()).toEqual(['NEAR_EXPIRY', 'PENDING_CREDIT']);
  });

  it('scopes dismissal exclusion by userId', async () => {
    await getStoreAlertItemsData(STORE_ID, USER_ID);

    expect(mockDismissalFindMany).toHaveBeenCalledWith({
      where: { userId: USER_ID, storeId: STORE_ID },
      select: { batchId: true, alertType: true },
    });
  });

  it('caps expired/nearExpiry to 10 items each for display, independent of how many classifyStoreBatchAlertsService returns', async () => {
    const expired = Array.from({ length: 15 }, (_, i) => classifiedBatch({ id: `batch-${i}` }));
    mockClassifyStoreBatchAlertsService.mockResolvedValue({ expired, nearExpiry: [] });

    const items = await getStoreAlertItemsData(STORE_ID, USER_ID);

    expect(items).toHaveLength(10);
  });
});
