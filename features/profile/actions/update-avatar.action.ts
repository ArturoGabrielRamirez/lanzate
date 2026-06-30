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

/** Yup schema: avatarUrl must be a non-empty, valid URL string. */
const updateAvatarSchema = yup.object({
  avatarUrl: yup
    .string()
    .required(PROFILE_ERROR_MESSAGES.INVALID_URL)
    .url(PROFILE_ERROR_MESSAGES.INVALID_URL),
});

/**
 * Update Avatar Server Action
 *
 * Persists the user's chosen avatar URL to the `avatarUrl` field on the
 * User record and revalidates the profile page so the new image is shown
 * immediately after selection.
 *
 * Accepted sources for the URL:
 *  - A DiceBear CDN URL (generated client-side, no upload needed)
 *  - An OAuth provider profile picture (from user_metadata.avatar_url)
 *  - A Supabase Storage public URL (custom upload via uploadMediaAction)
 *
 * @param avatarUrl - Public URL of the selected avatar image.
 * @returns ActionResponse<void>
 *
 * @example
 * ```ts
 * const result = await updateAvatarAction('https://api.dicebear.com/9.x/lorelei/svg?seed=me@example.com');
 * if (!result.hasError) toast.success('Avatar updated!');
 * ```
 */
export async function updateAvatarAction(
  avatarUrl: string,
) {
  return actionWrapper<void>(async () => {
    // Validate input
    const { avatarUrl: validatedUrl } = await updateAvatarSchema.validate({ avatarUrl });

    const { dbUser } = await requireAuth(PROFILE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const updated = await prisma.user.update({
      where: { id: dbUser.id },
      data: { avatarUrl: validatedUrl },
      select: { id: true },
    });

    if (!updated) {
      return formatError(PROFILE_ERROR_MESSAGES.AVATAR_UPDATE_FAILED);
    }

    revalidatePath('/profile');

    return formatSuccess(PROFILE_SUCCESS_MESSAGES.AVATAR_UPDATED, undefined);
  });
}
