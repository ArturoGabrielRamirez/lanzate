/**
 * Toggle Product Like Data Function
 *
 * Removes the user's like on the product if there is one (always allowed, so a person can clear a like
 * on something that is no longer available); otherwise creates it when `canCreate` is true. The change and
 * its LikeEvent are written in one transaction. Creating uses `skipDuplicates`, so two clicks at the same
 * time cannot leave two likes or two events. Returns the outcome and the product's total likes.
 *
 * @param input.userId    - Database ID of the user who likes
 * @param input.productId - Database ID of the product
 * @param input.storeId   - The product's store (copied into the event)
 * @param input.canCreate - Whether a new like is allowed (the service decides)
 */

import { prisma } from '@/features/core';
import type { ToggleLikeOutcome } from '@/features/likes/types';

export async function toggleProductLikeData(input: {
  userId: string;
  productId: string;
  storeId: string;
  canCreate: boolean;
}): Promise<{ outcome: ToggleLikeOutcome; count: number }> {
  const { userId, productId, storeId, canCreate } = input;

  const outcome = await prisma.$transaction(async (tx): Promise<ToggleLikeOutcome> => {
    const removed = await tx.productLike.deleteMany({ where: { userId, productId } });
    if (removed.count > 0) {
      await tx.likeEvent.create({
        data: { userId, targetType: 'PRODUCT', storeId, productId, action: 'UNLIKED' },
      });
      return 'unliked';
    }

    if (!canCreate) return 'blocked';

    const created = await tx.productLike.createMany({ data: [{ userId, productId }], skipDuplicates: true });
    if (created.count > 0) {
      await tx.likeEvent.create({
        data: { userId, targetType: 'PRODUCT', storeId, productId, action: 'LIKED' },
      });
    }
    return 'liked';
  });

  const count = await prisma.productLike.count({ where: { productId } });
  return { outcome, count };
}
