/**
 * Enable Expiry Tracking Service
 *
 * Flips Product.tracksExpiry to true, but first guards against the data-loss
 * scenario documented in docs/inventory-batches-expiry.md hallazgo 6 (and
 * docs/branch-delete.md hallazgo #99): a variant+branch that already carries
 * VariantInventory stock with zero ProductBatch rows behind it would have
 * that stock silently overwritten the moment the first batch gets created,
 * because createBatchService resyncs VariantInventory to SUM(ProductBatch)
 * (an absolute set, not an increment) — see create-batch.service.ts.
 *
 * Fix: block activation outright when such "undeclared" stock exists. The
 * owner must zero it out (or declare it via a first batch that already
 * accounts for the full quantity) before enabling tracking. This is
 * intentionally simpler/safer than making the resync additive, which would
 * require touching the same resync logic shared by
 * create-batch/approve-batch-adjustment/resolve-batch-hold (hallazgo 2).
 */

import { prisma } from '@/features/core';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import type { EnableExpiryTrackingServiceInput } from '@/features/product-expiry/types';

export async function enableExpiryTrackingService(
  input: EnableExpiryTrackingServiceInput,
): Promise<void> {
  // Ownership check — verify product belongs to this store (prevents IDOR)
  const product = await prisma.product.findUnique({
    where: { id: input.productId, storeId: input.storeId },
    select: { id: true },
  });

  if (!product) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
  }

  const variantsWithStock = await prisma.variantInventory.findMany({
    where: {
      quantity: { gt: 0 },
      variant: { productId: input.productId },
    },
    select: { variantId: true, branchId: true },
  });

  if (variantsWithStock.length > 0) {
    const existingBatches = await prisma.productBatch.findMany({
      where: { productId: input.productId },
      select: { variantId: true, branchId: true },
    });

    const combosWithBatches = new Set(
      existingBatches.map((batch) => `${batch.variantId}:${batch.branchId}`),
    );

    const hasUndeclaredStock = variantsWithStock.some(
      (entry) => !combosWithBatches.has(`${entry.variantId}:${entry.branchId}`),
    );

    if (hasUndeclaredStock) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_HAS_UNTRACKED_STOCK);
    }
  }

  await prisma.product.update({
    where: { id: input.productId, storeId: input.storeId },
    data: { tracksExpiry: true },
  });
}
