'use server';

/**
 * Get Public Liked Items Server Action
 *
 * Feeds the profile's Likes tab. Public (visitors have no session), so it trusts nothing from the client
 * but the profile id: who is asking comes from the session, and the service decides what that viewer may
 * read (the owner's `showLikedProducts` switch included).
 *
 * @param userId - Database ID of the profile being viewed
 */

import { getUserBySupabaseId } from '@/features/auth/data';
import { getAuthUser } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getPublicLikedItemsService } from '@/features/user-profile/services';
import type { PublicLikedItems } from '@/features/user-profile/types';

export async function getPublicLikedItemsAction(userId: string) {
  return actionWrapper<PublicLikedItems>(async () => {
    let viewerId: string | undefined;
    try {
      const authUser = await getAuthUser();
      if (authUser) viewerId = (await getUserBySupabaseId(authUser.id)).id;
    } catch {
      // No readable session: treated as a visitor
    }

    const items = await getPublicLikedItemsService({ profileUserId: userId, viewerId });
    return formatSuccess('userProfile.success.likesLoaded', items);
  });
}
