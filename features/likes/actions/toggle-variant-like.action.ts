'use server';

/**
 * Toggle Variant Like Server Action
 *
 * Gives or removes the signed-in user's like on a variant of a product. The user always comes from the
 * session, never from a parameter.
 *
 * @param variantId - Database ID of the variant
 */

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { LIKES_ERROR_MESSAGES, LIKES_SUCCESS_MESSAGES } from '@/features/likes/constants';
import { toggleVariantLikeSchema } from '@/features/likes/schemas';
import { toggleVariantLikeService } from '@/features/likes/services';
import type { ToggleLikeResult } from '@/features/likes/types';

export async function toggleVariantLikeAction(variantId: string) {
  return actionWrapper<ToggleLikeResult>(async () => {
    const { variantId: validatedVariantId } = await toggleVariantLikeSchema.validate({ variantId });

    const { dbUser } = await requireAuth(LIKES_ERROR_MESSAGES.NOT_AUTHENTICATED);
    if (dbUser.isAnonymized) throw new Error(LIKES_ERROR_MESSAGES.ACCOUNT_ANONYMIZED);

    const result = await toggleVariantLikeService(dbUser.id, validatedVariantId);

    // The liker's own public profile lists their likes
    revalidatePath(`/u/${dbUser.username}`);

    return formatSuccess(result.liked ? LIKES_SUCCESS_MESSAGES.LIKED : LIKES_SUCCESS_MESSAGES.UNLIKED, result);
  });
}
