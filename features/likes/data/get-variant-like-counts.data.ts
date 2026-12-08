/**
 * Get Product Like Count Data Function
 *
 * Total likes of a product. Counts every like, including those of accounts that were anonymized.
 *
 * @param productId - Database ID of the product
 */

import { prisma } from '@/features/core';

export async function getProductLikeCountData(productId: string): Promise<number> {
  return prisma.productLike.count({ where: { productId } });
}
