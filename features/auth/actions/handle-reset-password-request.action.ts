'use server';

import { headers } from 'next/headers';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_RESET_PASSWORD_UPDATE_ROUTE,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import {
  resetPasswordRequestSchema,
  type ResetPasswordRequestInput,
} from '@/features/auth/schemas/auth.schema';
import { PasswordResetEmail } from '@/features/global/components/email-templates';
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
 * 6. Return success response
 *
 * Security Note:
 * - Always returns success even if email doesn't exist in system
 * - This prevents email enumeration attacks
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

    // Always return success even if email doesn't exist
    // This prevents email enumeration attacks
    return formatSuccess(AUTH_SUCCESS_MESSAGES.PASSWORD_RESET_REQUEST, null);
  });
}
