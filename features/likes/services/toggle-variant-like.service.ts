/**
 * Toggle Variant Like Service
 *
 * Gives or removes the user's like on a variant (each variant is its own card in the store).
 * - Removing a like is always allowed, even if the variant is no longer available.
 * - A new like needs the variant to be visible to the public (not archived, its product active and not
 *   deleted, its store open and enabled) and the user not to be the store's owner or an active employee.
 *
 * @param userId    - Database ID of the user who likes (always from the session)
 * @param variantId - Database ID of the variant
 * @returns The new state and the variant's total likes
 */

import { LIKES_ERROR_MESSAGES } from '@/features/likes/constants';
import { getLikeableVariantData, toggleVariantLikeData } from '@/features/likes/data';
import type { ToggleLikeResult } from '@/features/likes/types';

export async function toggleVariantLikeService(userId: string, variantId: string): Promise<ToggleLikeResult> {
  const variant = await getLikeableVariantData(variantId, userId);
  if (!variant) throw new Error(LIKES_ERROR_MESSAGES.PRODUCT_NOT_FOUND);

  const { outcome, count } = await toggleVariantLikeData({
    userId,
    variantId,
    productId: variant.productId,
    storeId: variant.storeId,
    canCreate: variant.isAvailable && !variant.isStoreStaff,
  });

  if (outcome === 'blocked') {
    throw new Error(variant.isStoreStaff ? LIKES_ERROR_MESSAGES.OWN_STORE : LIKES_ERROR_MESSAGES.NOT_AVAILABLE);
  }

  return { liked: outcome === 'liked', count };
}
