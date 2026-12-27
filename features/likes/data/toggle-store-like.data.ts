/**
 * Toggle Store Like Data Function
 *
 * Same as toggleProductLikeData, for a like on a store as a whole.
 *
 * @param input.userId    - Database ID of the user who likes
 * @param input.storeId   - Database ID of the store
 * @param input.canCreate - Whether a new like is allowed (the service decides)
 */

import { prisma } from '@/features/core';
import type { ToggleLikeOutcome } from '@/features/likes/types';

export async function toggleStoreLikeData(input: {
  userId: string;
  storeId: string;
  canCreate: boolean;
}): Promise<{ outcome: ToggleLikeOutcome; count: number }> {
  const { userId, storeId, canCreate } = input;

  const outcome = await prisma.$transaction(async (tx): Promise<ToggleLikeOutcome> => {
    const removed = await tx.storeLike.deleteMany({ where: { userId, storeId } });
    if (removed.count > 0) {
      await tx.likeEvent.create({ data: { userId, targetType: 'STORE', storeId, action: 'UNLIKED' } });
      return 'unliked';
    }

    if (!canCreate) return 'blocked';

    const created = await tx.storeLike.createMany({ data: [{ userId, storeId }], skipDuplicates: true });
    if (created.count > 0) {
      await tx.likeEvent.create({ data: { userId, targetType: 'STORE', storeId, action: 'LIKED' } });
    }
    return 'liked';
  });

  const count = await prisma.storeLike.count({ where: { storeId } });
  return { outcome, count };
}
