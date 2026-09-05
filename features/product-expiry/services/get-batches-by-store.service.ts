/**
 * Get Batches By Store Service
 *
 * Fetches paginated batches for a store, resolves per-product effective threshold,
 * appends expiryStatus to each batch, and supports client-side status filtering.
 */

import { prisma } from '@/features/core';
import { getBatchesByStoreData } from '@/features/product-expiry/data/get-batches-by-store.data';
import type { GetBatchesByStoreFilters } from '@/features/product-expiry/data/get-batches-by-store.data';
import { deriveExpiryStatus } from '@/features/product-expiry/utils/derive-expiry-status';
import type { ExpiryStatus, ProductBatchRow } from '@/features/product-expiry/types';

const DEFAULT_EXPIRY_THRESHOLD = 7;

export interface GetBatchesByStoreServiceInput {
  storeId: string;
  filters?: GetBatchesByStoreFilters;
}

export interface GetBatchesByStoreServiceResult {
  batches: ProductBatchRow[];
  total: number;
  page: number;
  pageSize: number;
}

export async function getBatchesByStoreService({
  storeId,
  filters = {},
}: GetBatchesByStoreServiceInput): Promise<GetBatchesByStoreServiceResult> {
  // Fetch store-level alert threshold
  const alertSettings = await prisma.storeAlertSettings.findUnique({
    where: { storeId },
    select: { expiryAlertDaysThreshold: true },
  });

  const storeThreshold = alertSettings?.expiryAlertDaysThreshold ?? DEFAULT_EXPIRY_THRESHOLD;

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
