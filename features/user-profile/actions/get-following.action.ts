'use server';

/**
 * Get Following Server Action
 *
 * Returns the list of users that the given user follows (ACCEPTED status only).
 * Public read-only action — no auth required.
 *
 * @param userId - Database ID of the profile owner
 * @returns ServerResponse with array of FollowUserEntry
 */

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getFollowingData } from '@/features/user-profile/data';
import type { FollowUserEntry } from '@/features/user-profile/types';

export async function getFollowingAction(userId: string) {
  return actionWrapper<FollowUserEntry[]>(async () => {
    const following = await getFollowingData(userId);
    return formatSuccess('userProfile.success.followingLoaded', following);
  });
}
