'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import {
  acceptFollowRequestData,
  getFollowRequestData,
} from '@/features/global/data/manage-follow-request.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PUBLIC_PROFILE_REVALIDATE_PATH } from '@/features/user-profile/constants/public-profile.constants';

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

    revalidatePath(PUBLIC_PROFILE_REVALIDATE_PATH, 'page');

    return formatSuccess(ACCEPT_SUCCESS, updated);
  });
}
