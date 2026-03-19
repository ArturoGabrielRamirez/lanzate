'use server';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { getUserBySupabaseId } from '@/features/auth/data';
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from '@/features/auth/schemas/auth.schema';
import { getAuthUser } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { createClient } from '@/lib/supabase/server';

/**
 * Password Reset Server Action
 *
 * Updates the user's password after they have clicked the reset link in their email.
 * This action is called from the password reset form page.
 *
 * Flow:
 * 1. Validate new password with resetPasswordSchema (password + confirmPassword)
 * 2. Create Supabase client
 * 3. Update password via Supabase Auth updateUser method
 * 4. Retrieve authenticated user and database user record
 * 5. Fire-and-forget: log PASSWORD_RESET_COMPLETE activity
 * 6. Return success response
 *
 * Security Note:
 * - User must have a valid reset token in their session from the email link
 * - Token validation is handled automatically by Supabase
 *
 * @param input - Password reset form data (password, confirmPassword)
 * @returns ServerResponse indicating success or error
 *
 * @example
 * ```tsx
 * const result = await handleResetPasswordAction({
 *   password: 'NewPassword123',
 *   confirmPassword: 'NewPassword123'
 * });
 *
 * if (!result.hasError) {
 *   // Password reset successful, redirect to login
 *   redirect('/login');
 * }
 * ```
 */
export async function handleResetPasswordAction(input: ResetPasswordInput) {
  return actionWrapper(async () => {
    const validatedData = await resetPasswordSchema.validate(input);

    const { password } = validatedData;

    const supabase = await createClient();

    const { error } = await supabase.auth.updateUser({
      password,
    });

    if (error) {
      console.error('[handleResetPasswordAction] Supabase update error:', error);
      throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
    }

    // Retrieve the authenticated user to get the database user ID for the log entry
    const authUser = await getAuthUser();
    if (authUser) {
      const dbUser = await getUserBySupabaseId(authUser.id).catch(() => null);
      if (dbUser) {
        // Fire-and-forget: log password reset complete — never block response
        try {
          void insertActivityLog({
            userId: dbUser.id,
            action: ACTIVITY_ACTIONS.PASSWORD_RESET_COMPLETE,
            entityType: ENTITY_TYPES.USER,
            entityId: dbUser.id,
          });
        } catch (e) {
          console.error('[handleResetPasswordAction] Log error:', e);
        }
      }
    }

    return formatSuccess(AUTH_SUCCESS_MESSAGES.PASSWORD_RESET, null);
  });
}
