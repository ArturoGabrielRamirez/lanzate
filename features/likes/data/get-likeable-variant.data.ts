/**
 * Get Likeable Variant Data Function
 *
 * Reads a variant (whatever its state) with what is needed to decide if `userId` may add a new like:
 * whether it is visible to the public and whether the user is staff of its store. Returns null when the
 * variant does not exist.
 *
 * @param variantId - Database ID of the variant
 * @param userId    - Database ID of the user who likes
 */

import { prisma } from '@/features/core';
import type { LikeableVariant } from '@/features/likes/types';

export async function getLikeableVariantData(variantId: string, userId: string): Promise<LikeableVariant | null> {
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    select: {
      id: true,
      productId: true,
      storeId: true,
      deletedAt: true,
      product: { select: { status: true, deletedAt: true } },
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

  if (!variant) return null;

  const { product, store } = variant;
  return {
    id: variant.id,
    productId: variant.productId,
    storeId: variant.storeId,
    isAvailable:
      !variant.deletedAt &&
      product.status === 'ACTIVE' &&
      !product.deletedAt &&
      store.isEnabled &&
      store.storefrontEnabled &&
      !store.deletedAt,
    isStoreStaff: store.ownerId === userId || store.employees.length > 0,
  };
}
