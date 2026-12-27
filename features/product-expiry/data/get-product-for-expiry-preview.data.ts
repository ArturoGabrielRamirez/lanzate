import { prisma } from '@/features/core';
import type { ProductForExpiryPreview } from '@/features/product-expiry/types';

/**
 * Get Product For Expiry Preview Data
 *
 * The product of a store with its variants (label attributes and the state `computeBlockingCause` needs),
 * for the activation preview. Plain read, no locks. Null when the product doesn't exist in that store.
 */
export async function getProductForExpiryPreviewData(
  storeId: string,
  productId: string,
): Promise<ProductForExpiryPreview | null> {
  return prisma.product.findFirst({
    where: { id: productId, storeId },
    select: {
      deletedAt: true,
      tracksExpiry: true,
      variants: {
        select: {
          id: true,
          sku: true,
          deletedAt: true,
          trackInventory: true,
          attributeValues: { include: { attributeValue: { include: { attribute: true } } } },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  });
}
