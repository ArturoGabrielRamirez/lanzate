/**
 * Unit tests for getStoreAlertItemsData.
 *
 * Covers two real bugs found in production data (2026-10-21, store
 * "Lo de Mauri"): per-product expiryAlertDaysOverride was never resolved
 * (only the store-wide/default threshold was used), so two Coca batches
 * expiring weeks out were wrongly flagged as near-expiry despite the
 * product having a 7-day override. Also covers the dismissal-escalation
 * property from the original version of this test.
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

function daysFromNow(n: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
}

function candidateBatch(overrides: Partial<{
  id: string;
  batchCode: string | null;
  quantity: number;
  expiryDate: Date;
  product: { name: string; expiryAlertDaysOverride: number | null };
}> = {}) {
  return {
    id: BATCH_ID,
    batchCode: 'L-1',
    quantity: 5,
    expiryDate: daysFromNow(10),
    product: { name: 'Coca', expiryAlertDaysOverride: null },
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
  it('respects the per-product expiryAlertDaysOverride, not just the store-wide default (regression)', async () => {
    // Real-world repro: product override = 7 days, batch expires in 18 days.
    // With the old 30-day fallback this incorrectly showed as NEAR_EXPIRY.
    mockBatchFindMany
      .mockResolvedValueOnce([
        candidateBatch({ expiryDate: daysFromNow(18), product: { name: 'Coca', expiryAlertDaysOverride: 7 } }),
      ])
      .mockResolvedValueOnce([]); // pendingCredit

    const items = await getStoreAlertItemsData(STORE_ID, USER_ID);

    expect(items).toHaveLength(0);
  });

  it('flags a batch as NEAR_EXPIRY when it falls within its own product override, even if the store default would not have flagged it', async () => {
    mockBatchFindMany
      .mockResolvedValueOnce([
        candidateBatch({ expiryDate: daysFromNow(5), product: { name: 'Coca', expiryAlertDaysOverride: 7 } }),
      ])
      .mockResolvedValueOnce([]);

    const items = await getStoreAlertItemsData(STORE_ID, USER_ID);

    expect(items).toHaveLength(1);
    expect(items[0].alertType).toBe('NEAR_EXPIRY');
  });

  it('falls back to the store setting, then to DEFAULT_EXPIRY_THRESHOLD_DAYS (7), never the old 30-day badge default', async () => {
    mockAlertSettingsFindUnique.mockResolvedValue(null); // no store setting configured either
    mockBatchFindMany
      .mockResolvedValueOnce([
        candidateBatch({ expiryDate: daysFromNow(10), product: { name: 'Coca', expiryAlertDaysOverride: null } }),
      ])
      .mockResolvedValueOnce([]);

    const items = await getStoreAlertItemsData(STORE_ID, USER_ID);

    // 10 days out, no override, no store setting -> falls back to 7-day
    // default -> should NOT be near-expiry (would have been, under the old 30-day fallback).
    expect(items).toHaveLength(0);
  });

  it('excludes only the dismissed (batchId, alertType) pair, not the whole batch', async () => {
    mockBatchFindMany
      .mockResolvedValueOnce([candidateBatch({ expiryDate: daysFromNow(-1) })]) // expired
      .mockResolvedValueOnce([candidateBatch()]); // pendingCredit
    mockDismissalFindMany.mockResolvedValue([{ batchId: BATCH_ID, alertType: 'EXPIRED' }]);

    const items = await getStoreAlertItemsData(STORE_ID, USER_ID);

    expect(items).toHaveLength(1);
    expect(items[0].alertType).toBe('PENDING_CREDIT');
  });

  it('does not suppress EXPIRED when only NEAR_EXPIRY was dismissed for that batch (severity escalation)', async () => {
    mockBatchFindMany
      .mockResolvedValueOnce([candidateBatch({ expiryDate: daysFromNow(-1) })]) // now expired
      .mockResolvedValueOnce([]);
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
});
