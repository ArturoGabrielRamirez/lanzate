'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
  USER_PROFILE_ERROR_MESSAGES,
  USER_PROFILE_SUCCESS_MESSAGES,
} from '@/features/user-profile/constants';
import { PUBLIC_PROFILE_REVALIDATE_PATH } from '@/features/user-profile/constants/public-profile.constants';
import { followUserSchema } from '@/features/user-profile/schemas';
import { followUserService } from '@/features/user-profile/services';

export async function followUserAction(followingId: string) {
  return actionWrapper(async () => {
    const { followingId: validatedFollowingId } = await followUserSchema.validate({ followingId });

    const { dbUser } = await requireAuth(USER_PROFILE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    if (dbUser.id === validatedFollowingId) {
      throw new Error(USER_PROFILE_ERROR_MESSAGES.CANNOT_FOLLOW_SELF);
    }

    const { follow } = await followUserService(dbUser.id, validatedFollowingId);

    revalidatePath(PUBLIC_PROFILE_REVALIDATE_PATH, 'page');

    return formatSuccess(USER_PROFILE_SUCCESS_MESSAGES.FOLLOWED, follow);
  });
}
