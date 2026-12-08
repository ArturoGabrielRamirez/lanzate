/**
 * Get My Store Likes Data Function
 *
 * What one user has liked inside one store: the products (by id) and the store itself. One small read per
 * storefront visit, so the hearts of a whole page can be drawn without a query per card.
 *
 * @param userId  - Database ID of the user
 * @param storeId - Database ID of the store
 */

import { prisma } from '@/features/core';

export async function getMyStoreLikesData(
  userId: string,
  storeId: string,
): Promise<{ productIds: string[]; storeLiked: boolean }> {
  const [products, store] = await Promise.all([
    prisma.productLike.findMany({
      where: { userId, product: { storeId } },
      select: { productId: true },
    }),
    prisma.storeLike.findUnique({
      where: { userId_storeId: { userId, storeId } },
      select: { id: true },
    }),
  ]);

  return { productIds: products.map((like) => like.productId), storeLiked: store !== null };
}
