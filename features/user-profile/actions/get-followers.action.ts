'use server';

/**
 * Get Followers Server Action
 *
 * Returns the accepted followers of a profile for the followers dialog. Public (visitors have no session),
 * so it trusts nothing from the client but the profile id: who is asking comes from the session, and the
 * service decides whether that viewer may read the list (a private profile only gives it to its owner and
 * accepted followers).
 *
 * @param userId - Database ID of the profile owner
 * @returns ServerResponse with array of FollowUserEntry
 */

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getProfileFollowListService } from '@/features/user-profile/services';
import type { FollowUserEntry } from '@/features/user-profile/types';
import { getOptionalViewerId } from '@/features/user-profile/utils/get-optional-viewer-id';

export async function getFollowersAction(userId: string) {
  return actionWrapper<FollowUserEntry[]>(async () => {
    const followers = await getProfileFollowListService({
      profileUserId: userId,
      viewerId: await getOptionalViewerId(),
      direction: 'followers',
    });
    return formatSuccess('userProfile.success.followersLoaded', followers);
  });
}
