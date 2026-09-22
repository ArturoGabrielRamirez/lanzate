'use server';

/**
 * Get Followers Server Action
 *
 * Returns the list of accepted followers for a given user.
 * Public read-only action — no auth required (follower lists are visible to any viewer).
 *
 * @param userId - Database ID of the profile owner
 * @returns ServerResponse with array of FollowUserEntry
 */

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getFollowersData } from '@/features/user-profile/data';
import type { FollowUserEntry } from '@/features/user-profile/types';

export async function getFollowersAction(userId: string) {
  return actionWrapper<FollowUserEntry[]>(async () => {
    const followers = await getFollowersData(userId);
    return formatSuccess('userProfile.success.followersLoaded', followers);
  });
}
