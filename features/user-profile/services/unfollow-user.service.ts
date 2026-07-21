import {
  deleteFollowData,
  getFollowStatusData,
  getUserProfileStatusData,
} from '@/features/user-profile/data';
import { USER_PROFILE_ERROR_MESSAGES } from '@/features/user-profile/constants';

export async function unfollowUserService(
  followerId: string,
  followingId: string,
): Promise<{ username: string }> {
  const [existing, targetUser] = await Promise.all([
    getFollowStatusData(followerId, followingId),
    getUserProfileStatusData(followingId),
  ]);

  if (!existing) {
    throw new Error(USER_PROFILE_ERROR_MESSAGES.NOT_FOLLOWING);
  }

  await deleteFollowData(followerId, followingId);

  return { username: targetUser?.username ?? '' };
}
