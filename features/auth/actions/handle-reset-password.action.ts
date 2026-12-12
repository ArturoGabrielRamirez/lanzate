'use server';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
  SUPABASE_SAME_PASSWORD_CODE,
} from '@/features/auth/constants';
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from '@/features/auth/schemas/auth.schema';
import { ensureDbUserService } from '@/features/auth/services';
import { closeOtherSessionsService } from '@/features/auth/services/close-other-sessions.service';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { fireLog } from '@/features/global/utils/fire-log';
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
 * 3. Update password via Supabase Auth updateUser method (a `same_password` rejection
 *    becomes a neutral "choose a different password" message; any other error is generic)
 * 4. Close the account's other sessions (signOut scope 'others', same client)
 * 5. Retrieve authenticated user and database user record
 * 6. Fire-and-forget: log PASSWORD_RESET_COMPLETE activity
 * 7. Return success response (short message if closing the other sessions failed)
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
      // Neutral message: never state which password is the current one
      throw new Error(
        error.code === SUPABASE_SAME_PASSWORD_CODE
          ? AUTH_ERROR_MESSAGES.SAME_PASSWORD_RESET
          : AUTH_ERROR_MESSAGES.GENERIC_ERROR,
      );
    }

    // Before getUser/ensureDbUserService: closing the other sessions must not
    // depend on the `users` row resolving. Never fails the action.
    const othersClosed = await closeOtherSessionsService(supabase);

    // Retrieve the authenticated user to get the database user ID for the log entry.
    // Must reuse THIS `supabase` client (not a fresh one from getAuthUser())
    // so that, if ensureDbUserService has to sign out below, it clears the
    // cookies on this same response.
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (authUser) {
      // The password update above already succeeded on Supabase's side —
      // don't fail this action over a `users` row that fails to resolve
      // (e.g. this was a never-confirmed signup, or the rare duplicate-
      // identity case). ensureDbUserService already signs the session out
      // if it can't resolve/create the row, so the person lands on /login
      // already signed out instead of stuck "authenticated" with no dbUser
      // (see ensure-db-user.service.ts) — just don't let that failure mask
      // the password change that did succeed.
      try {
        const dbUser = await ensureDbUserService(supabase, authUser);

        // Fire-and-forget: log password reset complete — never block response
        fireLog({
          userId: dbUser.id,
          action: ACTIVITY_ACTIONS.PASSWORD_RESET_COMPLETE,
          entityType: ENTITY_TYPES.USER,
          entityId: dbUser.id,
        });
      } catch (dbUserError) {
        console.error('[handleResetPasswordAction] Could not resolve/create dbUser:', dbUserError);
      }
    }

    return formatSuccess(
      othersClosed
        ? AUTH_SUCCESS_MESSAGES.PASSWORD_RESET
        : AUTH_SUCCESS_MESSAGES.PASSWORD_RESET_SHORT,
      null,
    );
  });
}
