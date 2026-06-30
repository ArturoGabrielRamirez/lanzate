'use server';

import { revalidatePath } from 'next/cache';
import * as yup from 'yup';

import { requireAuth } from '@/features/auth/utils';
import { prisma } from '@/features/core';
import {
  PROFILE_ERROR_MESSAGES,
  PROFILE_SUCCESS_MESSAGES,
} from '@/features/profile/constants';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatError, formatSuccess } from '@/features/global/utils/format-response';

/** Yup schema: bannerUrl must be a non-empty, valid URL string. */
const updateBannerSchema = yup.object({
  bannerUrl: yup
    .string()
    .required(PROFILE_ERROR_MESSAGES.INVALID_URL)
    .url(PROFILE_ERROR_MESSAGES.INVALID_URL),
});

/**
 * Update Banner Server Action
 *
 * Persists the user's chosen banner URL to the `bannerUrl` field on the
 * User record and revalidates the profile page so the new image is shown
 * immediately after selection.
 *
 * Accepted sources for the URL:
 *  - A curated preset from BANNER_PRESETS (Unsplash / Picsum CDN)
 *  - A Supabase Storage public URL (custom upload via uploadMediaAction)
 *
 * @param bannerUrl - Public URL of the selected banner image.
 * @returns ActionResponse<void>
 *
 * @example
 * ```ts
 * const result = await updateBannerAction('https://images.unsplash.com/photo-xxx');
 * if (!result.hasError) toast.success('Banner updated!');
 * ```
 */
export async function updateBannerAction(
  bannerUrl: string,
) {
  return actionWrapper<void>(async () => {
    // Validate input
    const { bannerUrl: validatedUrl } = await updateBannerSchema.validate({ bannerUrl });

    const { dbUser } = await requireAuth(PROFILE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const updated = await prisma.user.update({
      where: { id: dbUser.id },
      data: { bannerUrl: validatedUrl },
      select: { id: true },
    });

    if (!updated) {
      return formatError(PROFILE_ERROR_MESSAGES.BANNER_UPDATE_FAILED);
    }

    revalidatePath('/profile');

    return formatSuccess(PROFILE_SUCCESS_MESSAGES.BANNER_UPDATED, undefined);
  });
}
