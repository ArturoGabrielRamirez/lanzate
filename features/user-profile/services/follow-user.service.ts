import { USER_PROFILE_ERROR_MESSAGES } from '@/features/user-profile/constants';
import {
  createFollowData,
  getFollowStatusData,
  getUserProfileStatusData,
} from '@/features/user-profile/data';

import type { UserFollow } from '@prisma/client';


export async function followUserService(
  followerId: string,
  followingId: string,
): Promise<{ follow: UserFollow; username: string }> {
  const targetUser = await getUserProfileStatusData(followingId);

  if (!targetUser) {
    throw new Error(USER_PROFILE_ERROR_MESSAGES.PROFILE_NOT_FOUND);
  }

  const existing = await getFollowStatusData(followerId, followingId);

  if (existing) {
    throw new Error(USER_PROFILE_ERROR_MESSAGES.ALREADY_FOLLOWING);
  }

  const status = targetUser.profileIsPublic ? 'ACCEPTED' : 'PENDING';
  const follow = await createFollowData(followerId, followingId, status);

  return { follow, username: targetUser.username };
}
