/**
 * Toggle Product Like Service
 *
 * Gives or removes the user's like on a product.
 * - Removing a like is always allowed, even if the product is no longer available.
 * - A new like needs the product to be visible to the public (active, not deleted, store open and
 *   enabled) and the user not to be the store's owner or an active employee.
 *
 * @param userId    - Database ID of the user who likes (always from the session)
 * @param productId - Database ID of the product
 * @returns The new state and the product's total likes
 */

import { LIKES_ERROR_MESSAGES } from '@/features/likes/constants';
import { getLikeableProductData, toggleProductLikeData } from '@/features/likes/data';
import type { ToggleLikeResult } from '@/features/likes/types';

export async function toggleProductLikeService(userId: string, productId: string): Promise<ToggleLikeResult> {
  const product = await getLikeableProductData(productId, userId);
  if (!product) throw new Error(LIKES_ERROR_MESSAGES.PRODUCT_NOT_FOUND);

  const { outcome, count } = await toggleProductLikeData({
    userId,
    productId,
    storeId: product.storeId,
    canCreate: product.isAvailable && !product.isStoreStaff,
  });

  if (outcome === 'blocked') {
    throw new Error(product.isStoreStaff ? LIKES_ERROR_MESSAGES.OWN_STORE : LIKES_ERROR_MESSAGES.NOT_AVAILABLE);
  }

  return { liked: outcome === 'liked', count };
}
