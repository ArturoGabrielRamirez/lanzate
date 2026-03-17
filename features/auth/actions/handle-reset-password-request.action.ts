'use server';

import { headers } from 'next/headers';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_RESET_PASSWORD_UPDATE_ROUTE,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { findUserByEmailData } from '@/features/auth/data';
import {
  resetPasswordRequestSchema,
  type ResetPasswordRequestInput,
} from '@/features/auth/schemas/auth.schema';
import { PasswordResetEmail } from '@/features/global/components/email-templates';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { sendEmail } from '@/features/global/services/email.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { createClient } from '@/lib/supabase/server';

/**
 * Password Reset Request Server Action
 *
 * Sends a password reset email to the user via Supabase Auth.
 * Also fires a supplementary branded confirmation email.
 *
 * Flow:
 * 1. Validate email with resetPasswordRequestSchema
 * 2. Extract host from headers to build redirect URL
 * 3. Create Supabase client
 * 4. Send reset email via Supabase resetPasswordForEmail
 * 5. Fire-and-forget: send branded PasswordResetEmail confirmation
 * 6. Fire-and-forget: log PASSWORD_RESET_REQUEST if user exists (anti-enumeration: skip if not found)
 * 7. Return success response
 *
 * Security Note:
 * - Always returns success even if email doesn't exist in system
 * - This prevents email enumeration attacks
 * - Logging is also skipped when user is not found to avoid observable side-channels
 *
 * @param input - Password reset request form data (email only)
 * @returns ServerResponse indicating success or error
 *
 * @example
 * ```tsx
 * const result = await handleResetPasswordRequestAction({
 *   email: 'user@example.com'
 * });
 *
 * if (!result.hasError) {
 *   // Show confirmation page
 *   redirect('/reset-password/confirmation');
 * }
 * ```
 */
export async function handleResetPasswordRequestAction(
  input: ResetPasswordRequestInput
) {
  return actionWrapper(async () => {
    const validatedData = await resetPasswordRequestSchema.validate(input);

    const { email } = validatedData;

    const headersList = await headers();
    const host = headersList.get('host') || '';
    const protocol = process.env.NODE_ENV === 'development' ? 'http' : 'https';
    const baseUrl = `${protocol}://${host}`;

    const supabase = await createClient();

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${baseUrl}${AUTH_RESET_PASSWORD_UPDATE_ROUTE}`,
    });

    if (error) {
      console.error('[handleResetPasswordRequestAction] Supabase reset error:', error);
      throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
    }

    // Fire-and-forget: send supplementary branded confirmation email
    try {
      void sendEmail({
        to: email,
        subject: 'Solicitud de cambio de contraseña',
        react: PasswordResetEmail({ email }),
      });
    } catch (e) {
      console.error('[handleResetPasswordRequestAction] Email send error:', e);
    }

    // Fire-and-forget: log password reset request — skip if user not found (anti-enumeration)
    const dbUser = await findUserByEmailData(email);
    if (dbUser) {
      try {
        void insertActivityLog({
          userId: dbUser.id,
          action: ACTIVITY_ACTIONS.PASSWORD_RESET_REQUEST,
          entityType: ENTITY_TYPES.USER,
          entityId: dbUser.id,
        });
      } catch (e) {
        console.error('[handleResetPasswordRequestAction] Log error:', e);
      }
    }

    // Always return success even if email doesn't exist
    // This prevents email enumeration attacks
    return formatSuccess(AUTH_SUCCESS_MESSAGES.PASSWORD_RESET_REQUEST, null);
  });
}
