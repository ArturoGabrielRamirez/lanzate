/**
 * Follow User Service
 *
 * Business-logic layer for creating a follow relationship.
 *
 * Determines the correct initial status based on the target user's
 * profileIsPublic flag:
 *   - Public profile  → status = ACCEPTED  (instant follow)
 *   - Private profile → status = PENDING   (requires approval)
 *
 * Throws when:
 * - The target user does not exist
 * - A follow record already exists for the pair (duplicate follow attempt)
 *
 * No Prisma calls here — all DB interaction is delegated to the data layer.
 *
 * @param followerId  - Database ID of the authenticated user who wants to follow
 * @param followingId - Database ID of the user to be followed
 * @returns The created UserFollow record
 */

import type { UserFollow } from '@prisma/client';

import {
  createFollowData,
  getFollowStatusData,
  getUserProfileStatusData,
} from '@/features/user-profile/data';
import {
  USER_PROFILE_ERROR_MESSAGES,
} from '@/features/user-profile/constants';

export async function followUserService(
  followerId: string,
  followingId: string,
): Promise<UserFollow> {
  // Guard: target user must exist
  const targetUser = await getUserProfileStatusData(followingId);

  if (!targetUser) {
    throw new Error(USER_PROFILE_ERROR_MESSAGES.PROFILE_NOT_FOUND);
  }

  // Guard: prevent duplicate follow records
  const existing = await getFollowStatusData(followerId, followingId);

  if (existing) {
    throw new Error(USER_PROFILE_ERROR_MESSAGES.ALREADY_FOLLOWING);
  }

  // Determine status based on target profile visibility
  const status = targetUser.profileIsPublic ? 'ACCEPTED' : 'PENDING';

  return createFollowData(followerId, followingId, status);
}
