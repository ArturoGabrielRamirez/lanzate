/**
 * Unit tests for classifyStoreBatchAlertsService.
 *
 * Regression coverage for a real bug found in production data (2026-10-21,
 * store "Lo de Mauri"): per-product expiryAlertDaysOverride was never
 * resolved by the old inline logic (only the store-wide/default threshold
 * was used, falling back to a stale 30-day default), so two Coca batches
 * expiring weeks out were wrongly flagged as near-expiry despite the
 * product having a 7-day override. This logic now backs both the store
 * notification bell (getStoreAlertItemsData) and the "Vencimientos" card
 * on the store overview page (getExpiryAlertCountData).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockAlertSettingsFindUnique = vi.fn();
const mockBatchFindMany = vi.fn();

vi.mock('@/features/core', () => ({
  prisma: {
    storeAlertSettings: { findUnique: (...args: unknown[]) => mockAlertSettingsFindUnique(...args) },
    productBatch: { findMany: (...args: unknown[]) => mockBatchFindMany(...args) },
  },
}));

import { classifyStoreBatchAlertsService } from '@/features/product-expiry/services/classify-store-batch-alerts.service';

const STORE_ID = 'store-001';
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
  mockBatchFindMany.mockResolvedValue([]);
});

describe('classifyStoreBatchAlertsService', () => {
  it('respects the per-product expiryAlertDaysOverride, not just the store-wide default (regression)', async () => {
    // Real-world repro: product override = 7 days, batch expires in 18 days.
    // With the old 30-day fallback this incorrectly showed as NEAR_EXPIRY.
    mockBatchFindMany.mockResolvedValue([
      candidateBatch({ expiryDate: daysFromNow(18), product: { name: 'Coca', expiryAlertDaysOverride: 7 } }),
    ]);

    const result = await classifyStoreBatchAlertsService(STORE_ID);

    expect(result.expired).toHaveLength(0);
    expect(result.nearExpiry).toHaveLength(0);
  });

  it('flags a batch as NEAR_EXPIRY when it falls within its own product override, even if the store default would not have flagged it', async () => {
    mockBatchFindMany.mockResolvedValue([
      candidateBatch({ expiryDate: daysFromNow(5), product: { name: 'Coca', expiryAlertDaysOverride: 7 } }),
    ]);

    const result = await classifyStoreBatchAlertsService(STORE_ID);

    expect(result.nearExpiry).toHaveLength(1);
    expect(result.expired).toHaveLength(0);
  });

  it('falls back to the store setting, then to DEFAULT_EXPIRY_THRESHOLD_DAYS (7), never the old 30-day badge default', async () => {
    mockAlertSettingsFindUnique.mockResolvedValue(null); // no store setting configured either
    mockBatchFindMany.mockResolvedValue([
      candidateBatch({ expiryDate: daysFromNow(10), product: { name: 'Coca', expiryAlertDaysOverride: null } }),
    ]);

    const result = await classifyStoreBatchAlertsService(STORE_ID);

    // 10 days out, no override, no store setting -> falls back to 7-day
    // default -> should NOT be near-expiry (would have been, under the old 30-day fallback).
    expect(result.nearExpiry).toHaveLength(0);
    expect(result.expired).toHaveLength(0);
  });

  it('uses the store-wide setting when there is no product override', async () => {
    mockAlertSettingsFindUnique.mockResolvedValue({ expiryAlertDaysThreshold: 15 });
    mockBatchFindMany.mockResolvedValue([
      candidateBatch({ expiryDate: daysFromNow(10), product: { name: 'Coca', expiryAlertDaysOverride: null } }),
    ]);

    const result = await classifyStoreBatchAlertsService(STORE_ID);

    expect(result.nearExpiry).toHaveLength(1);
  });

  it('classifies an already-expired batch as EXPIRED regardless of threshold', async () => {
    mockBatchFindMany.mockResolvedValue([candidateBatch({ expiryDate: daysFromNow(-5) })]);

    const result = await classifyStoreBatchAlertsService(STORE_ID);

    expect(result.expired).toHaveLength(1);
    expect(result.nearExpiry).toHaveLength(0);
  });

  it('does not cap the number of classified batches', async () => {
    const many = Array.from({ length: 25 }, (_, i) =>
      candidateBatch({ id: `batch-${i}`, expiryDate: daysFromNow(-1) }),
    );
    mockBatchFindMany.mockResolvedValue(many);

    const result = await classifyStoreBatchAlertsService(STORE_ID);

    expect(result.expired).toHaveLength(25);
  });
});
