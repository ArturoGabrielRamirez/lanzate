/**
 * Disable Expiry Tracking Service
 *
 * Flips Product.tracksExpiry to false, but first guards against the inverse
 * of enable-expiry-tracking.service.ts's data-loss scenario: disabling with
 * active batches still in the system would make
 * pos-order-transaction.service.ts stop attempting FEFO deduction against
 * them on the next sale, leaving ProductBatch quantities frozen and
 * desynced from VariantInventory from then on — same end symptom as the
 * old delete+recreate variant bug (docs/product-edit-variants.md hallazgo 2),
 * caused a different way.
 *
 * Fix: block deactivation outright while any ProductBatch for this product
 * still has quantity > 0. The owner must deplete (or zero out) those batches
 * first — see docs/product-edit-variants.md decisión de negocio 1.
 */

import { prisma } from '@/features/core';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getActiveBatchQuantitySumData } from '@/features/product-expiry/data/get-active-batch-quantity-sum.data';
import type { DisableExpiryTrackingServiceInput } from '@/features/product-expiry/types';

export async function disableExpiryTrackingService(
  input: DisableExpiryTrackingServiceInput,
): Promise<void> {
  // Ownership check — verify product belongs to this store (prevents IDOR)
  const product = await prisma.product.findUnique({
    where: { id: input.productId, storeId: input.storeId, deletedAt: null },
    select: { id: true },
  });

  if (!product) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
  }

  if ((await getActiveBatchQuantitySumData(input.productId)) > 0) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_HAS_ACTIVE_BATCHES);
  }

  await prisma.product.update({
    where: { id: input.productId, storeId: input.storeId },
    data: { tracksExpiry: false, expiryAlertDaysOverride: null },
  });
}
