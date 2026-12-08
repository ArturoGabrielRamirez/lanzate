'use server';

/**
 * Get My Store Likes Server Action
 *
 * Read by the storefront in the browser after it loads (the pages are cached, so what one person liked
 * can never be part of the HTML). Public: a visitor without session gets `authenticated: false` and no
 * likes. The user always comes from the session, never from a parameter.
 *
 * @param storeId - Database ID of the store being visited
 */

import { getUserBySupabaseId } from '@/features/auth/data';
import { getAuthUser } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { LIKES_SUCCESS_MESSAGES } from '@/features/likes/constants';
import { getMyStoreLikesData } from '@/features/likes/data';
import { toggleStoreLikeSchema } from '@/features/likes/schemas';
import type { MyStoreLikes } from '@/features/likes/types';

const NO_LIKES: MyStoreLikes = { authenticated: false, variantIds: [], storeLiked: false };

export async function getMyStoreLikesAction(storeId: string) {
  return actionWrapper<MyStoreLikes>(async () => {
    const { storeId: validatedStoreId } = await toggleStoreLikeSchema.validate({ storeId });

    let userId: string | null = null;
    try {
      const authUser = await getAuthUser();
      if (authUser) userId = (await getUserBySupabaseId(authUser.id)).id;
    } catch {
      // No readable session: treated as a visitor
    }

    if (!userId) return formatSuccess(LIKES_SUCCESS_MESSAGES.LOADED, NO_LIKES);

    const likes = await getMyStoreLikesData(userId, validatedStoreId);
    return formatSuccess(LIKES_SUCCESS_MESSAGES.LOADED, { authenticated: true, ...likes });
  });
}
