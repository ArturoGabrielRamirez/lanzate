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

  // An anonymized account's row is never deleted, only anonymized — without
  // this check a follow request could be created against it and stay PENDING
  // forever, since the account can never accept/reject it again
  // (profileIsPublic=false, account_locked_until=+7 years; docs/account-store-branch-lifecycle.md §7, #39).
  if (targetUser.isAnonymized) {
    throw new Error(USER_PROFILE_ERROR_MESSAGES.ACCOUNT_ANONYMIZED);
  }

  const existing = await getFollowStatusData(followerId, followingId);

  if (existing) {
    throw new Error(USER_PROFILE_ERROR_MESSAGES.ALREADY_FOLLOWING);
  }

  const status = targetUser.profileIsPublic ? 'ACCEPTED' : 'PENDING';
  const follow = await createFollowData(followerId, followingId, status);

  return { follow, username: targetUser.username };
}
