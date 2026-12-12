/**
 * Toggle Variant Like Data Function
 *
 * Removes the user's like on the variant if there is one (always allowed, so a person can clear a like
 * on something that is no longer available); otherwise creates it when `canCreate` is true. The change and
 * its LikeEvent are written in one transaction. Creating uses `skipDuplicates`, so two clicks at the same
 * time cannot leave two likes or two events. Returns the outcome and the variant's total likes.
 *
 * @param input.userId    - Database ID of the user who likes
 * @param input.variantId - Database ID of the variant
 * @param input.productId - The variant's product (stored in the like and in the event)
 * @param input.storeId   - The variant's store (copied into the event)
 * @param input.canCreate - Whether a new like is allowed (the service decides)
 */

import { prisma } from '@/features/core';
import type { ToggleLikeOutcome } from '@/features/likes/types';

export async function toggleVariantLikeData(input: {
  userId: string;
  variantId: string;
  productId: string;
  storeId: string;
  canCreate: boolean;
}): Promise<{ outcome: ToggleLikeOutcome; count: number }> {
  const { userId, variantId, productId, storeId, canCreate } = input;

  const outcome = await prisma.$transaction(async (tx): Promise<ToggleLikeOutcome> => {
    const removed = await tx.productLike.deleteMany({ where: { userId, variantId } });
    if (removed.count > 0) {
      await tx.likeEvent.create({
        data: { userId, targetType: 'PRODUCT', storeId, productId, variantId, action: 'UNLIKED' },
      });
      return 'unliked';
    }

    if (!canCreate) return 'blocked';

    const created = await tx.productLike.createMany({
      data: [{ userId, productId, variantId }],
      skipDuplicates: true,
    });
    if (created.count > 0) {
      await tx.likeEvent.create({
        data: { userId, targetType: 'PRODUCT', storeId, productId, variantId, action: 'LIKED' },
      });
    }
    return 'liked';
  });

  const count = await prisma.productLike.count({ where: { variantId } });
  return { outcome, count };
}
