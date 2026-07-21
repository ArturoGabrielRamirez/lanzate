'use server';

/**
 * Check Username Availability Server Action
 *
 * Validates the username format and checks whether it is already taken
 * by another user. Used for real-time debounced feedback in the profile
 * settings username field.
 *
 * This action is read-only — it does NOT call revalidatePath.
 *
 * Flow:
 * 1. Validate username format with usernameSchema
 * 2. requireAuth → get authenticated dbUser (needed for excludeUserId)
 * 3. Call checkUsernameAvailabilityService
 * 4. Return availability result
 *
 * @param username - The username to check for availability
 * @returns ServerResponse with { available: boolean } or validation error
 */

import { requireAuth } from '@/features/auth/utils';
import {
  USER_PROFILE_ERROR_MESSAGES,
  USER_PROFILE_SUCCESS_MESSAGES,
} from '@/features/user-profile/constants';
import { usernameSchema } from '@/features/user-profile/schemas';
import { checkUsernameAvailabilityService } from '@/features/user-profile/services';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatError, formatSuccess } from '@/features/global/utils/format-response';

export async function checkUsernameAvailabilityAction(username: string) {
  return actionWrapper<{ available: boolean }>(async () => {
    // 1. Validate format
    const { username: validatedUsername } = await usernameSchema.validate({ username });

    // 2. Authenticate (needed to exclude own username from the uniqueness check)
    const { dbUser } = await requireAuth(USER_PROFILE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    // 3. Check availability
    const isAvailable = await checkUsernameAvailabilityService(validatedUsername, dbUser.id);

    if (!isAvailable) {
      return formatError(USER_PROFILE_ERROR_MESSAGES.USERNAME_TAKEN);
    }

    return formatSuccess(USER_PROFILE_SUCCESS_MESSAGES.USERNAME_AVAILABLE, { available: true });
  });
}
