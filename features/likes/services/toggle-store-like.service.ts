/**
 * Toggle Store Like Service
 *
 * Gives or removes the user's like on a store as a whole. Same rules as toggleProductLikeService.
 *
 * @param userId  - Database ID of the user who likes (always from the session)
 * @param storeId - Database ID of the store
 * @returns The new state and the store's total likes
 */

import { LIKES_ERROR_MESSAGES } from '@/features/likes/constants';
import { getLikeableStoreData, toggleStoreLikeData } from '@/features/likes/data';
import type { ToggleLikeResult } from '@/features/likes/types';

export async function toggleStoreLikeService(userId: string, storeId: string): Promise<ToggleLikeResult> {
  const store = await getLikeableStoreData(storeId, userId);
  if (!store) throw new Error(LIKES_ERROR_MESSAGES.STORE_NOT_FOUND);

  const { outcome, count } = await toggleStoreLikeData({
    userId,
    storeId,
    canCreate: store.isAvailable && !store.isStoreStaff,
  });

  if (outcome === 'blocked') {
    throw new Error(store.isStoreStaff ? LIKES_ERROR_MESSAGES.OWN_STORE : LIKES_ERROR_MESSAGES.NOT_AVAILABLE);
  }

  return { liked: outcome === 'liked', count };
}
