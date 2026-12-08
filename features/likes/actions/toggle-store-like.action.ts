'use server';

/**
 * Toggle Store Like Server Action
 *
 * Gives or removes the signed-in user's like on a store as a whole. The user always comes from the
 * session, never from a parameter.
 *
 * @param storeId - Database ID of the store
 */

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { LIKES_ERROR_MESSAGES, LIKES_SUCCESS_MESSAGES } from '@/features/likes/constants';
import { toggleStoreLikeSchema } from '@/features/likes/schemas';
import { toggleStoreLikeService } from '@/features/likes/services';
import type { ToggleLikeResult } from '@/features/likes/types';

export async function toggleStoreLikeAction(storeId: string) {
  return actionWrapper<ToggleLikeResult>(async () => {
    const { storeId: validatedStoreId } = await toggleStoreLikeSchema.validate({ storeId });

    const { dbUser } = await requireAuth(LIKES_ERROR_MESSAGES.NOT_AUTHENTICATED);
    if (dbUser.isAnonymized) throw new Error(LIKES_ERROR_MESSAGES.ACCOUNT_ANONYMIZED);

    const result = await toggleStoreLikeService(dbUser.id, validatedStoreId);

    // The liker's own public profile lists their likes
    revalidatePath(`/u/${dbUser.username}`);

    return formatSuccess(result.liked ? LIKES_SUCCESS_MESSAGES.LIKED : LIKES_SUCCESS_MESSAGES.UNLIKED, result);
  });
}
