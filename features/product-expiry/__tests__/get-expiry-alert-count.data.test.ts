/**
 * Unit test for getExpiryAlertCountData (Hallazgo 3 fix).
 *
 * Confirms it delegates to the shared, override-aware classifier instead
 * of the old inline logic that ignored Product.expiryAlertDaysOverride and
 * fell back to a stale 30-day default. No userId/dismissal involvement —
 * confirmed with the user that this card (the "Vencimientos" overview card)
 * should always show the true count, independent of what any individual
 * user dismissed in the store notification bell.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockClassifyStoreBatchAlertsService = vi.fn();

vi.mock('@/features/product-expiry/services/classify-store-batch-alerts.service', () => ({
  classifyStoreBatchAlertsService: (...args: unknown[]) => mockClassifyStoreBatchAlertsService(...args),
}));

import { getExpiryAlertCountData } from '@/features/product-expiry/data/get-expiry-alert-count.data';

const STORE_ID = 'store-001';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getExpiryAlertCountData', () => {
  it('delegates to classifyStoreBatchAlertsService with just the storeId (no userId)', async () => {
    mockClassifyStoreBatchAlertsService.mockResolvedValue({ expired: [], nearExpiry: [] });

    await getExpiryAlertCountData(STORE_ID);

    expect(mockClassifyStoreBatchAlertsService).toHaveBeenCalledWith(STORE_ID);
    expect(mockClassifyStoreBatchAlertsService).toHaveBeenCalledTimes(1);
  });

  it('returns the lengths of the classified arrays', async () => {
    mockClassifyStoreBatchAlertsService.mockResolvedValue({
      expired: [{}, {}],
      nearExpiry: [{}, {}, {}],
    });

    const result = await getExpiryAlertCountData(STORE_ID);

    expect(result).toEqual({ nearExpiry: 3, expired: 2 });
  });
});
