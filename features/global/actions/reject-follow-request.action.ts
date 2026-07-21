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
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
  getFollowRequestData,
  rejectFollowRequestData,
} from '@/features/global/data/manage-follow-request.data';

const REJECT_ERROR_NOT_AUTHENTICATED = 'global.errors.notAuthenticated';
const REJECT_ERROR_NOT_FOUND = 'global.errors.followRequestNotFound';
const REJECT_ERROR_UNAUTHORIZED = 'global.errors.unauthorized';
const REJECT_SUCCESS = 'global.success.followRequestRejected';

export async function rejectFollowRequestAction(followId: string) {
  return actionWrapper<void>(async () => {
    const { dbUser } = await requireAuth(REJECT_ERROR_NOT_AUTHENTICATED);

    const followRecord = await getFollowRequestData(followId);

    if (!followRecord) {
      throw new Error(REJECT_ERROR_NOT_FOUND);
    }

    if (followRecord.followingId !== dbUser.id) {
      throw new Error(REJECT_ERROR_UNAUTHORIZED);
    }

    await rejectFollowRequestData(followId);

    revalidatePath(`/u/${followRecord.following.username}`);

    return formatSuccess(REJECT_SUCCESS, undefined);
  });
}
