'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import {
  getFollowRequestData,
  rejectFollowRequestData,
} from '@/features/global/data/manage-follow-request.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PUBLIC_PROFILE_REVALIDATE_PATH } from '@/features/user-profile/constants/public-profile.constants';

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

    revalidatePath(PUBLIC_PROFILE_REVALIDATE_PATH, 'page');

    return formatSuccess(REJECT_SUCCESS, undefined);
  });
}
