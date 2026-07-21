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
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
  acceptFollowRequestData,
  getFollowRequestData,
} from '@/features/global/data/manage-follow-request.data';

const ACCEPT_ERROR_NOT_AUTHENTICATED = 'global.errors.notAuthenticated';
const ACCEPT_ERROR_NOT_FOUND = 'global.errors.followRequestNotFound';
const ACCEPT_ERROR_UNAUTHORIZED = 'global.errors.unauthorized';
const ACCEPT_SUCCESS = 'global.success.followRequestAccepted';

export async function acceptFollowRequestAction(followId: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ACCEPT_ERROR_NOT_AUTHENTICATED);

    const followRecord = await getFollowRequestData(followId);

    if (!followRecord) {
      throw new Error(ACCEPT_ERROR_NOT_FOUND);
    }

    if (followRecord.followingId !== dbUser.id) {
      throw new Error(ACCEPT_ERROR_UNAUTHORIZED);
    }

    const updated = await acceptFollowRequestData(followId);

    revalidatePath(`/u/${followRecord.following.username}`);

    return formatSuccess(ACCEPT_SUCCESS, updated);
  });
}
