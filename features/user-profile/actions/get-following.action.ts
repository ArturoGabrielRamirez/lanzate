'use server';

/**
 * Get Following Server Action
 *
 * One page of the accounts a profile follows (accepted follows only) for the following dialog.
 * Public (visitors have no session), so it trusts nothing from the client but the profile id and the page:
 * who is asking comes from the session, and the service decides whether that viewer may read the list (a
 * private profile only gives it to its owner and accepted followers). The page size is kept within
 * PUBLIC_FOLLOW_LIST_MAX_PAGE_SIZE.
 *
 * @param userId  - Database ID of the profile owner
 * @param options - 1-based page and rows per page
 */

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PUBLIC_FOLLOW_LIST_MAX_PAGE_SIZE, PUBLIC_FOLLOW_LIST_PAGE_SIZE } from '@/features/user-profile/constants';
import { getProfileFollowListService } from '@/features/user-profile/services';
import type { FollowListPage } from '@/features/user-profile/types';
import { getOptionalViewerId } from '@/features/user-profile/utils/get-optional-viewer-id';

export async function getFollowingAction(userId: string, options: { page?: number; limit?: number } = {}) {
  return actionWrapper<FollowListPage>(async () => {
    const limit = Math.min(
      Math.max(Math.floor(options.limit ?? PUBLIC_FOLLOW_LIST_PAGE_SIZE) || 1, 1),
      PUBLIC_FOLLOW_LIST_MAX_PAGE_SIZE,
    );
    const list = await getProfileFollowListService({
      profileUserId: userId,
      viewerId: await getOptionalViewerId(),
      direction: 'following',
      page: options.page ?? 1,
      limit,
    });
    return formatSuccess('userProfile.success.followingLoaded', list);
  });
}
