'use server';

/**
 * Unfollow User Server Action
 *
 * Authenticates the current user and removes an existing follow relationship.
 *
 * Flow:
 * 1. Validate followingId with Yup schema
 * 2. requireAuth → get authenticated dbUser
 * 3. Call unfollowUserService (throws if no existing record)
 * 4. Revalidate the target user's public profile path
 *
 * @param followingId - Database ID of the user to unfollow
 * @returns ServerResponse void or error
 */

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { getUserProfileStatusData } from '@/features/user-profile/data';
import {
  USER_PROFILE_ERROR_MESSAGES,
  USER_PROFILE_SUCCESS_MESSAGES,
} from '@/features/user-profile/constants';
import { followUserSchema } from '@/features/user-profile/schemas';
import { unfollowUserService } from '@/features/user-profile/services';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

export async function unfollowUserAction(followingId: string) {
  return actionWrapper<void>(async () => {
    // 1. Validate input
    const { followingId: validatedFollowingId } = await followUserSchema.validate({ followingId });

    // 2. Authenticate
    const { dbUser } = await requireAuth(USER_PROFILE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    // 3. Delete the follow relationship
    await unfollowUserService(dbUser.id, validatedFollowingId);

    // 4. Revalidate the target user's public profile page
    const targetUser = await getUserProfileStatusData(validatedFollowingId);
    if (targetUser) {
      revalidatePath(`/u/${targetUser.username}`);
    }

    return formatSuccess(USER_PROFILE_SUCCESS_MESSAGES.UNFOLLOWED, undefined);
  });
}
