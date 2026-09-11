/**
 * Get Batches By Product Data Function
 *
 * Returns all ProductBatch rows for a specific product (and optionally variant),
 * with product, variant, and branch relations included.
 */

import { prisma } from '@/features/core';
import type { ProductBatchWithRelations } from '@/features/product-expiry/types';

export interface GetBatchesByProductParams {
  productId: string;
  variantId?: string;
  storeId: string;
}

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
            select: { id: true, price: true, cost: true },
            orderBy: { createdAt: 'asc' as const },
            take: 1,
          },
        },
      },
      variant: true,
      branch: true,
      adjustments: {
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'desc' as const },
        take: 1,
      },
    },
    orderBy: [
      { expiryDate: 'asc' },
      { createdAt: 'desc' },
    ],
  });
}
