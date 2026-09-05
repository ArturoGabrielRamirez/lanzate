/**
 * Get Batches By Product Service
 *
 * Fetches batches for a product, resolves the effective threshold
 * (product.expiryAlertDaysOverride ?? storeAlertSettings.expiryAlertDaysThreshold),
 * and appends expiryStatus to each batch.
 */

import { prisma } from '@/features/core';
import { getBatchesByProductData } from '@/features/product-expiry/data/get-batches-by-product.data';
import { deriveExpiryStatus } from '@/features/product-expiry/utils/derive-expiry-status';
import type { ProductBatchRow } from '@/features/product-expiry/types';

const DEFAULT_EXPIRY_THRESHOLD = 7;

export interface GetBatchesByProductServiceInput {
  productId: string;
  variantId?: string;
  storeId: string;
}

export async function getBatchesByProductService({
  productId,
  variantId,
  storeId,
}: GetBatchesByProductServiceInput): Promise<ProductBatchRow[]> {
  // Resolve effective threshold for this product
  const [product, alertSettings] = await Promise.all([
    prisma.product.findUnique({
      where: { id: productId, storeId },
      select: { expiryAlertDaysOverride: true },
    }),
    prisma.storeAlertSettings.findUnique({
      where: { storeId },
      select: { expiryAlertDaysThreshold: true },
    }),
  ]);

  const effectiveThreshold =
    product?.expiryAlertDaysOverride ??
    alertSettings?.expiryAlertDaysThreshold ??
    DEFAULT_EXPIRY_THRESHOLD;

  const batches = await getBatchesByProductData({ productId, variantId, storeId });

  return batches.map((batch) => ({
    ...batch,
    expiryStatus: deriveExpiryStatus(batch.expiryDate, effectiveThreshold),
  }));
}
