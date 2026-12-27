'use server';

/**
 * Update Username Server Action
 *
 * Validates the username format, checks availability, and persists the
 * new username for the authenticated user.
 *
 * Flow:
 * 1. Validate username format with usernameSchema
 * 2. requireAuth → get authenticated dbUser
 * 3. Call updateUsernameService (checks availability, then updates)
 * 4. Revalidate /profile and /u/[newUsername]
 *
 * @param username - The new username to set
 * @returns ServerResponse void or error
 */

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
  USER_PROFILE_ERROR_MESSAGES,
  USER_PROFILE_SUCCESS_MESSAGES,
} from '@/features/user-profile/constants';
import { PROFILE_SETTINGS_REVALIDATE_PATH, PUBLIC_PROFILE_REVALIDATE_PATH } from '@/features/user-profile/constants/public-profile.constants';
import { usernameSchema } from '@/features/user-profile/schemas';
import { updateUsernameService } from '@/features/user-profile/services';

export async function updateUsernameAction(username: string) {
  return actionWrapper<void>(async () => {
    // 1. Validate format
    const { username: validatedUsername } = await usernameSchema.validate({ username });

    // 2. Authenticate
    const { dbUser } = await requireAuth(USER_PROFILE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    // 3. Check availability and update
    await updateUsernameService(dbUser.id, validatedUsername);

    // 4. Revalidate settings page and new public profile path
    revalidatePath(PROFILE_SETTINGS_REVALIDATE_PATH);
    revalidatePath(PUBLIC_PROFILE_REVALIDATE_PATH, 'page');

    return formatSuccess(USER_PROFILE_SUCCESS_MESSAGES.USERNAME_UPDATED, undefined);
  });
}
