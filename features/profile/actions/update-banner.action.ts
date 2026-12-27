'use server';

import { revalidatePath } from 'next/cache';
import * as yup from 'yup';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
  PROFILE_ERROR_MESSAGES,
  PROFILE_SUCCESS_MESSAGES,
} from '@/features/profile/constants';
import { updateUserBannerData } from '@/features/profile/data/update-user-banner.data';
import {
  PROFILE_SETTINGS_REVALIDATE_PATH,
  PUBLIC_PROFILE_REVALIDATE_PATH,
} from '@/features/user-profile/constants/public-profile.constants';

const updateBannerSchema = yup.object({
  bannerUrl: yup
    .string()
    .required(PROFILE_ERROR_MESSAGES.INVALID_URL)
    .url(PROFILE_ERROR_MESSAGES.INVALID_URL),
});

export async function updateBannerAction(bannerUrl: string) {
  return actionWrapper<void>(async () => {
    const { bannerUrl: validatedUrl } = await updateBannerSchema.validate({ bannerUrl });

    const { dbUser } = await requireAuth(PROFILE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    await updateUserBannerData(dbUser.id, validatedUrl);

    // The /profile screen, and the public profile that shows the same picture
    revalidatePath(PROFILE_SETTINGS_REVALIDATE_PATH);
    revalidatePath(PUBLIC_PROFILE_REVALIDATE_PATH, 'page');

    return formatSuccess(PROFILE_SUCCESS_MESSAGES.BANNER_UPDATED, undefined);
  });
}
