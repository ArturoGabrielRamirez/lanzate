import { prisma } from '@/lib/prisma';

/**
 * Get Variant For Stock Adjustment Data
 *
 * Only what adjustVariantStockService checks: whether the variant still exists,
 * its store, and whether its stock is adjustable (not lotes-tracked, not
 * "Stock ilimitado").
 */
export async function getVariantForStockAdjustmentData(variantId: string) {
  return prisma.productVariant.findUnique({
    where: { id: variantId },
    select: {
      deletedAt: true,
      trackInventory: true,
      product: { select: { storeId: true, tracksExpiry: true, trackInventory: true } },
    },
  });
}
