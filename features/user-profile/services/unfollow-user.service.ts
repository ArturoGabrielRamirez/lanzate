/**
 * Unfollow User Service
 *
 * Business-logic layer for removing a follow relationship.
 *
 * Throws when no existing follow record is found for the pair,
 * preventing silent no-ops from surfacing as false successes.
 *
 * No Prisma calls here — all DB interaction is delegated to the data layer.
 *
 * @param followerId  - Database ID of the authenticated user who wants to unfollow
 * @param followingId - Database ID of the user to be unfollowed
 */

import {
  deleteFollowData,
  getFollowStatusData,
} from '@/features/user-profile/data';
import {
  USER_PROFILE_ERROR_MESSAGES,
} from '@/features/user-profile/constants';

export async function unfollowUserService(
  followerId: string,
  followingId: string,
): Promise<void> {
  const existing = await getFollowStatusData(followerId, followingId);

  if (!existing) {
    throw new Error(USER_PROFILE_ERROR_MESSAGES.NOT_FOLLOWING);
  }

  await deleteFollowData(followerId, followingId);
}
