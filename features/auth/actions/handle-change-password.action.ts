'use server';

import { revalidatePath } from 'next/cache';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import {
  changePasswordSchema,
  type ChangePasswordInput,
} from '@/features/auth/schemas/auth.schema';
import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { createClient } from '@/lib/supabase/server';

/**
 * Change Password Server Action
 *
 * Allows an authenticated email/password user to change their current password.
 * Reauthenticates the user with their current password before applying the update.
 *
 * Flow:
 * 1. Validate input with changePasswordSchema (currentPassword, password, confirmPassword)
 * 2. Call requireAuth() to get the authenticated user
 * 3. Reauthenticate: verify currentPassword via signInWithPassword
 * 4. Update password via Supabase Auth updateUser method
 * 5. Fire-and-forget: log PASSWORD_CHANGE activity
 * 6. Revalidate /profile/security path
 * 7. Return success response
 *
 * Security Note:
 * - Reauthentication ensures the current password is known before changing it
 * - requireAuth() validates the session and retrieves the database user
 *
 * @param input - Change password form data (currentPassword, password, confirmPassword)
 * @returns ServerResponse indicating success or error
 *
 * @example
 * ```tsx
 * const result = await handleChangePasswordAction({
 *   currentPassword: 'OldPassword123',
 *   password: 'NewPassword456',
 *   confirmPassword: 'NewPassword456'
 * });
 *
 * if (!result.hasError) {
 *   // Password changed successfully
 * }
 * ```
 */
export async function handleChangePasswordAction(input: ChangePasswordInput) {
  return actionWrapper(async () => {
    const validatedData = await changePasswordSchema.validate(input);

    const { currentPassword, password } = validatedData;

    const { authUser, dbUser } = await requireAuth();

    const supabase = await createClient();

    // Reauthenticate to verify the user knows their current password
    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email: authUser.email!,
      password: currentPassword,
    });

    if (reauthError) {
      console.error('[handleChangePasswordAction] Reauthentication error:', reauthError);
      throw new Error(AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS);
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password,
    });

    if (updateError) {
      console.error('[handleChangePasswordAction] Supabase update error:', updateError);
      throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
    }

    // Fire-and-forget: log password change activity — never block response
    try {
      void insertActivityLog({
        userId: dbUser.id,
        action: ACTIVITY_ACTIONS.PASSWORD_CHANGE,
        entityType: ENTITY_TYPES.USER,
        entityId: dbUser.id,
      });
    } catch (e) {
      console.error('[handleChangePasswordAction] Log error:', e);
    }

    revalidatePath('/profile/security');

    return formatSuccess(AUTH_SUCCESS_MESSAGES.PASSWORD_CHANGE, null);
  });
}
