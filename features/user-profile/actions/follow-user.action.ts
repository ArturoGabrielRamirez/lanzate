'use server';

/**
 * Follow User Server Action
 *
 * Authenticates the current user and creates a follow relationship to the
 * target user. The resulting status (ACCEPTED or PENDING) is determined by
 * the target user's profileIsPublic flag inside the service layer.
 *
 * Flow:
 * 1. Validate followingId with Yup schema
 * 2. requireAuth → get authenticated dbUser
 * 3. Guard: prevent self-follow
 * 4. Call followUserService (determines ACCEPTED vs PENDING, creates record)
 * 5. Revalidate the target user's public profile path
 *
 * @param followingId - Database ID of the user to follow
 * @returns ServerResponse with the created UserFollow or error
 */

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { getUserProfileStatusData } from '@/features/user-profile/data';
import {
  USER_PROFILE_ERROR_MESSAGES,
  USER_PROFILE_SUCCESS_MESSAGES,
} from '@/features/user-profile/constants';
import { followUserSchema } from '@/features/user-profile/schemas';
import { followUserService } from '@/features/user-profile/services';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

export async function followUserAction(followingId: string) {
  return actionWrapper(async () => {
    // 1. Validate input
    const { followingId: validatedFollowingId } = await followUserSchema.validate({ followingId });

    // 2. Authenticate
    const { dbUser } = await requireAuth(USER_PROFILE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    // 3. Guard: prevent self-follow
    if (dbUser.id === validatedFollowingId) {
      throw new Error(USER_PROFILE_ERROR_MESSAGES.CANNOT_FOLLOW_SELF);
    }

    // 4. Create follow relationship (status determined by target's profileIsPublic)
    const follow = await followUserService(dbUser.id, validatedFollowingId);

    // 5. Revalidate the target user's public profile page
    const targetUser = await getUserProfileStatusData(validatedFollowingId);
    if (targetUser) {
      revalidatePath(`/u/${targetUser.username}`);
    }

    return formatSuccess(USER_PROFILE_SUCCESS_MESSAGES.FOLLOWED, follow);
  });
}
