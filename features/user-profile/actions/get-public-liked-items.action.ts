'use server';

/**
 * Get Public Liked Items Server Action
 *
 * Feeds the profile's Likes tab and the likes dialog. Public (visitors have no session), so it trusts
 * nothing from the client but the profile id, the kind and the page: who is asking comes from the session,
 * and the service decides what that viewer may read (the owner's `showLikedProducts` switch included).
 * The page size is kept within PUBLIC_LIKES_MAX_PAGE_SIZE.
 *
 * @param userId  - Database ID of the profile being viewed
 * @param options - kind ('variants', 'stores' or 'all'), 1-based page and rows per page
 */

import { getUserBySupabaseId } from '@/features/auth/data';
import { getAuthUser } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PUBLIC_LIKES_DIALOG_PAGE_SIZE, PUBLIC_LIKES_MAX_PAGE_SIZE } from '@/features/user-profile/constants';
import { getPublicLikedItemsService } from '@/features/user-profile/services';
import type { PublicLikedItems, PublicLikedKind } from '@/features/user-profile/types';

const KINDS: PublicLikedKind[] = ['variants', 'stores', 'all'];

export async function getPublicLikedItemsAction(
  userId: string,
  options: { kind?: PublicLikedKind; page?: number; limit?: number } = {},
) {
  return actionWrapper<PublicLikedItems>(async () => {
    const kind = options.kind && KINDS.includes(options.kind) ? options.kind : 'all';
    const limit = Math.min(Math.max(Math.floor(options.limit ?? PUBLIC_LIKES_DIALOG_PAGE_SIZE) || 1, 1), PUBLIC_LIKES_MAX_PAGE_SIZE);

    let viewerId: string | undefined;
    try {
      const authUser = await getAuthUser();
      if (authUser) viewerId = (await getUserBySupabaseId(authUser.id)).id;
    } catch {
      // No readable session: treated as a visitor
    }

    const items = await getPublicLikedItemsService({
      profileUserId: userId,
      viewerId,
      kind,
      page: options.page ?? 1,
      limit,
    });
    return formatSuccess('userProfile.success.likesLoaded', items);
  });
}
