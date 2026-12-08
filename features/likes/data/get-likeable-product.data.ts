/**
 * Get Likeable Product Data Function
 *
 * Reads a product (whatever its state) with what is needed to decide if `userId` may add a new like:
 * whether it is visible to the public and whether the user is staff of its store. Returns null when the
 * product does not exist.
 *
 * @param productId - Database ID of the product
 * @param userId    - Database ID of the user who likes
 */

import { prisma } from '@/features/core';
import type { LikeableProduct } from '@/features/likes/types';

export async function getLikeableProductData(productId: string, userId: string): Promise<LikeableProduct | null> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      storeId: true,
      status: true,
      deletedAt: true,
      store: {
        select: {
          ownerId: true,
          isEnabled: true,
          storefrontEnabled: true,
          deletedAt: true,
          employees: { where: { userId, is_active: true }, select: { id: true }, take: 1 },
        },
      },
    },
  });

  if (!product) return null;

  const { store } = product;
  return {
    id: product.id,
    storeId: product.storeId,
    isAvailable:
      product.status === 'ACTIVE' &&
      !product.deletedAt &&
      store.isEnabled &&
      store.storefrontEnabled &&
      !store.deletedAt,
    isStoreStaff: store.ownerId === userId || store.employees.length > 0,
  };
}
