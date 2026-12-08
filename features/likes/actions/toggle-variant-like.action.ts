'use server';

/**
 * Toggle Product Like Server Action
 *
 * Gives or removes the signed-in user's like on a product. The user always comes from the session,
 * never from a parameter.
 *
 * @param productId - Database ID of the product
 */

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { LIKES_ERROR_MESSAGES, LIKES_SUCCESS_MESSAGES } from '@/features/likes/constants';
import { toggleProductLikeSchema } from '@/features/likes/schemas';
import { toggleProductLikeService } from '@/features/likes/services';
import type { ToggleLikeResult } from '@/features/likes/types';

export async function toggleProductLikeAction(productId: string) {
  return actionWrapper<ToggleLikeResult>(async () => {
    const { productId: validatedProductId } = await toggleProductLikeSchema.validate({ productId });

    const { dbUser } = await requireAuth(LIKES_ERROR_MESSAGES.NOT_AUTHENTICATED);
    if (dbUser.isAnonymized) throw new Error(LIKES_ERROR_MESSAGES.ACCOUNT_ANONYMIZED);

    const result = await toggleProductLikeService(dbUser.id, validatedProductId);

    // The liker's own public profile lists their likes
    revalidatePath(`/u/${dbUser.username}`);

    return formatSuccess(result.liked ? LIKES_SUCCESS_MESSAGES.LIKED : LIKES_SUCCESS_MESSAGES.UNLIKED, result);
  });
}
