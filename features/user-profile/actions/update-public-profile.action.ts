'use server';

/**
 * Update Public Profile Server Action
 *
 * Authenticates the current user, validates the submitted profile fields,
 * and persists changes via the service layer.
 *
 * Flow:
 * 1. Validate formData with editProfileSchema
 * 2. requireAuth → get authenticated dbUser
 * 3. Call updatePublicProfileService
 * 4. Revalidate /profile and /u/[username]
 *
 * @param formData - Partial public profile fields to update
 * @returns ServerResponse void or error
 */

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
  PROFILE_SETTINGS_REVALIDATE_PATH,
  PUBLIC_PROFILE_REVALIDATE_PATH,
  USER_PROFILE_ERROR_MESSAGES,
  USER_PROFILE_SUCCESS_MESSAGES,
} from '@/features/user-profile/constants';
import { editProfileSchema } from '@/features/user-profile/schemas';
import { updatePublicProfileService } from '@/features/user-profile/services';
import type { EditProfileInput } from '@/features/user-profile/types';

export async function updatePublicProfileAction(formData: Partial<EditProfileInput>) {
  return actionWrapper<void>(async () => {
    // 1. Validate input
    const validated = await editProfileSchema.validate(formData, { abortEarly: true });

    // 2. Authenticate
    const { dbUser } = await requireAuth(USER_PROFILE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    // 3. Persist changes
    await updatePublicProfileService(dbUser.id, validated);

    // 4. Revalidate settings page and public profile
    revalidatePath(PROFILE_SETTINGS_REVALIDATE_PATH);
    revalidatePath(PUBLIC_PROFILE_REVALIDATE_PATH, 'page');

    return formatSuccess(USER_PROFILE_SUCCESS_MESSAGES.PROFILE_UPDATED, undefined);
  });
}
