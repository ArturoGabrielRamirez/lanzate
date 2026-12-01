/**
 * Enable Expiry Tracking Service
 *
 * Flips Product.tracksExpiry to true, but only when no variant × branch has
 * stock and its lots out of step (hasUndeclaredStockData, hallazgo 6 of
 * docs/inventory-batches-expiry.md): the stock without a lot would be sold as
 * good units and lots would drift (M9). Since A10 a lot never rewrites the
 * stock (it moves it by its difference), so the old risk of the first lot
 * overwriting the stock is gone; the guard stays so the product starts
 * tracking with every unit accounted for.
 *
 * This is the path for a product WITHOUT gaps. With gaps the way in is the
 * atomic activation that loads the initial lots (activateExpiryWithLotsService),
 * which creates them without moving stock and flips tracksExpiry in the same
 * transaction.
 */

import { prisma } from '@/features/core';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { hasUndeclaredStockData } from '@/features/product-expiry/data/has-undeclared-stock.data';
import type { EnableExpiryTrackingServiceInput } from '@/features/product-expiry/types';

export async function enableExpiryTrackingService(
  input: EnableExpiryTrackingServiceInput,
): Promise<void> {
  // Ownership check — verify product belongs to this store (prevents IDOR)
  const product = await prisma.product.findUnique({
    where: { id: input.productId, storeId: input.storeId, deletedAt: null },
    select: { id: true },
  });

  if (!product) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
  }

  if (await hasUndeclaredStockData(input.productId)) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_HAS_UNTRACKED_STOCK);
  }

  await prisma.product.update({
    where: { id: input.productId, storeId: input.storeId },
    data: { tracksExpiry: true },
  });
}
