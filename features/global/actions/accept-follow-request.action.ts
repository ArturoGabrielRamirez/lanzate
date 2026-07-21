'use server';

/**
 * Accept Follow Request Server Action
 *
 * Authenticates the current user and updates the given UserFollow record
 * status from PENDING to ACCEPTED. Revalidates the profile owner's
 * public profile path so the follower count updates immediately.
 *
 * Flow:
 * 1. requireAuth → verify the caller is authenticated
 * 2. Fetch the follow record; verify it targets the authenticated user
 * 3. Update UserFollow.status to ACCEPTED
 * 4. Revalidate the profile owner's /u/[username] path
 *
 * @param followId - Database ID of the UserFollow record to accept
 * @returns ServerResponse with the updated UserFollow or error
 */

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { prisma } from '@/features/core';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

const ACCEPT_ERROR_NOT_AUTHENTICATED = 'global.errors.notAuthenticated';
const ACCEPT_ERROR_NOT_FOUND = 'global.errors.followRequestNotFound';
const ACCEPT_ERROR_UNAUTHORIZED = 'global.errors.unauthorized';
const ACCEPT_SUCCESS = 'global.success.followRequestAccepted';

export async function acceptFollowRequestAction(followId: string) {
  return actionWrapper(async () => {
    // 1. Authenticate
    const { dbUser } = await requireAuth(ACCEPT_ERROR_NOT_AUTHENTICATED);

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
      throw new Error(ACCEPT_ERROR_NOT_FOUND);
    }

    if (followRecord.followingId !== dbUser.id) {
      throw new Error(ACCEPT_ERROR_UNAUTHORIZED);
    }

    // 3. Update status to ACCEPTED
    const updated = await prisma.userFollow.update({
      where: { id: followId },
      data: { status: 'ACCEPTED' },
    });

    // 4. Revalidate the profile owner's public profile page
    const ownerUsername = followRecord.following.username;
    revalidatePath(`/u/${ownerUsername}`);

    return formatSuccess(ACCEPT_SUCCESS, updated);
  });
}
