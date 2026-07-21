'use server';

/**
 * Reject Follow Request Server Action
 *
 * Authenticates the current user and deletes the given UserFollow record
 * (pending follow request). Revalidates the profile owner's public profile
 * path so the pending count updates immediately.
 *
 * Flow:
 * 1. requireAuth → verify the caller is authenticated
 * 2. Fetch the follow record; verify it targets the authenticated user
 * 3. Delete the UserFollow record
 * 4. Revalidate the profile owner's /u/[username] path
 *
 * @param followId - Database ID of the UserFollow record to reject/delete
 * @returns ServerResponse void or error
 */

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { prisma } from '@/features/core';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

const REJECT_ERROR_NOT_AUTHENTICATED = 'global.errors.notAuthenticated';
const REJECT_ERROR_NOT_FOUND = 'global.errors.followRequestNotFound';
const REJECT_ERROR_UNAUTHORIZED = 'global.errors.unauthorized';
const REJECT_SUCCESS = 'global.success.followRequestRejected';

export async function rejectFollowRequestAction(followId: string) {
  return actionWrapper<void>(async () => {
    // 1. Authenticate
    const { dbUser } = await requireAuth(REJECT_ERROR_NOT_AUTHENTICATED);

    // 2. Load the follow record and verify it targets the authenticated user
    const followRecord = await prisma.userFollow.findUnique({
      where: { id: followId },
      select: {
        id: true,
        followingId: true,
        following: { select: { username: true } },
      },
    });

    if (!followRecord) {
      throw new Error(REJECT_ERROR_NOT_FOUND);
    }

    if (followRecord.followingId !== dbUser.id) {
      throw new Error(REJECT_ERROR_UNAUTHORIZED);
    }

    // 3. Delete the follow record
    await prisma.userFollow.delete({ where: { id: followId } });

    // 4. Revalidate the profile owner's public profile page
    const ownerUsername = followRecord.following.username;
    revalidatePath(`/u/${ownerUsername}`);

    return formatSuccess(REJECT_SUCCESS, undefined);
  });
}
