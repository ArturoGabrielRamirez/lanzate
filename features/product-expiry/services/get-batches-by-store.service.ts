/**
 * Get Batches By Store Service
 *
 * Fetches paginated batches for a store, resolves per-product effective threshold,
 * appends expiryStatus to each batch, and supports client-side status filtering.
 */

import { prisma } from '@/features/core';
import { DEFAULT_EXPIRY_THRESHOLD_DAYS } from '@/features/product-expiry/constants';
import { getBatchesByStoreData } from '@/features/product-expiry/data/get-batches-by-store.data';
import type {
  ExpiryStatus,
  GetBatchesByStoreServiceInput,
  GetBatchesByStoreServiceResult,
  ProductBatchRow,
} from '@/features/product-expiry/types';
import { deriveExpiryStatus } from '@/features/product-expiry/utils/derive-expiry-status';

export async function getBatchesByStoreService({
  storeId,
  filters = {},
}: GetBatchesByStoreServiceInput): Promise<GetBatchesByStoreServiceResult> {
  // Fetch store-level alert threshold
  const alertSettings = await prisma.storeAlertSettings.findUnique({
    where: { storeId },
    select: { expiryAlertDaysThreshold: true },
  });

  const storeThreshold = alertSettings?.expiryAlertDaysThreshold ?? DEFAULT_EXPIRY_THRESHOLD_DAYS;

  // Fetch raw batches (pagination applied in data layer)
  const { batches: rawBatches, total, page, pageSize } = await getBatchesByStoreData({
    storeId,
    filters,
  });

  // Enrich each batch with expiryStatus using per-product override when available
  const enriched: ProductBatchRow[] = rawBatches.map((batch) => {
    const effectiveThreshold =
      batch.product.expiryAlertDaysOverride ?? storeThreshold;

    return {
      ...batch,
      expiryStatus: deriveExpiryStatus(batch.expiryDate, effectiveThreshold),
    };
  });

  // Apply status filter after computing statuses (status is not stored in DB)
  const { status } = filters;
  const filtered =
    status && status !== 'ALL'
      ? enriched.filter((b) => b.expiryStatus === (status as ExpiryStatus))
      : enriched;

  return {
    batches: filtered,
    total,
    page,
    pageSize,
  };
}
