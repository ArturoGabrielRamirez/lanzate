/**
 * Get Batches By Product Data Function
 *
 * Returns all ProductBatch rows for a specific product (and optionally variant),
 * with product, variant, and branch relations included.
 */

import { prisma } from '@/features/core';
import type { GetBatchesByProductParams, ProductBatchWithRelations } from '@/features/product-expiry/types';

export async function getBatchesByProductData({
  productId,
  variantId,
  storeId,
}: GetBatchesByProductParams): Promise<ProductBatchWithRelations[]> {
  return prisma.productBatch.findMany({
    where: {
      productId,
      storeId,
      ...(variantId ? { variantId } : {}),
    },
    include: {
      product: {
        include: {
          variants: {
            where: { deletedAt: null },
            select: { id: true, price: true, cost: true },
            orderBy: { createdAt: 'asc' as const },
            take: 1,
          },
        },
      },
      variant: true,
      branch: true,
      adjustments: {
        orderBy: { createdAt: 'desc' as const },
        // Who rejected or withdrew it, for the read-only view (bloque 4)
        include: { rejectedBy: { select: { displayName: true, username: true } } },
        take: 1,
      },
    },
    orderBy: [
      { expiryDate: 'asc' },
      { createdAt: 'desc' },
    ],
  });
}
