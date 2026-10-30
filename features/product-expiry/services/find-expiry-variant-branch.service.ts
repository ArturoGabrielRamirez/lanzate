import { prisma } from '@/features/core';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';

/**
 * Find Expiry Variant Branch Service
 *
 * Shared guard of the stock ↔ lots corrections (bloque 2): the variant is live,
 * of the store, of a product that tracks expiry with tracked stock, and the
 * branch is a live branch of the store. Returns the variant's productId.
 */
export async function findExpiryVariantBranchService(storeId: string, variantId: string, branchId: string): Promise<string> {
  const [variant, branch] = await Promise.all([
    prisma.productVariant.findFirst({
      where: { id: variantId, deletedAt: null, product: { storeId } },
      select: { productId: true, trackInventory: true, product: { select: { tracksExpiry: true, trackInventory: true } } },
    }),
    prisma.branch.findFirst({ where: { id: branchId, storeId, deletedAt: null }, select: { id: true } }),
  ]);

  if (!variant || !branch) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
  if (!variant.product.tracksExpiry || !variant.product.trackInventory || !variant.trackInventory) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_NOT_TRACKING_EXPIRY);
  }
  return variant.productId;
}
