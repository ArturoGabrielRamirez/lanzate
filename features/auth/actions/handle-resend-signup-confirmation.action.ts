'use server';

import { getLocale } from 'next-intl/server';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { RESEND_COOLDOWN_S } from '@/features/auth/constants/email-change.constants';
import {
  resendSignupConfirmationSchema,
  type ResendSignupConfirmationInput,
} from '@/features/auth/schemas/auth.schema';
import { safeAuthRedirectValue } from '@/features/auth/utils/resolve-auth-redirect';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatError, formatSuccess } from '@/features/global/utils/format-response';
import { createClient } from '@/lib/supabase/server';

/**
 * Resend Signup Confirmation Server Action
 *
 * Resends the Supabase signup confirmation email to the given address.
 * Called from the login page when the user gets the email_not_confirmed error.
 *
 * Flow:
 * 1. Validate input: email must be a valid email string
 * 2. Call supabase.auth.resend with type='signup' and the email
 * 3. On 429 rate-limit: return RATE_LIMIT_EXCEEDED error (no countdown needed)
 * 4. On other Supabase error: throw GENERIC_ERROR
 * 5. On success: return RESEND_SIGNUP_CONFIRMATION success response
 *
 * @param input - Object containing the email address to resend confirmation to
 * @param redirectTo - Optional post-auth destination to carry through to the
 *   new confirmation link's callback (same `?redirect=` convention as
 *   handleSignupAction) — without this, resending a confirmation email lost
 *   whatever `?redirect=` the original signup had (e.g. an invite-acceptance
 *   link), same bug class as the OAuth buttons
 *   (docs/account-store-branch-lifecycle.md §7, hallazgo 21).
 * @returns ServerResponse indicating success or error
 *
 * @example
 * ```tsx
 * const result = await handleResendSignupConfirmationAction({ email: 'user@example.com' });
 * if (!result.hasError) {
 *   // Confirmation email resent successfully
 * }
 * ```
 */
export async function handleResendSignupConfirmationAction(
  input: ResendSignupConfirmationInput,
  redirectTo?: string,
) {
  return actionWrapper(async () => {
    const { email } = await resendSignupConfirmationSchema.validate(input);

    const supabase = await createClient();
    // Same NEXT_PUBLIC_APP_URL as handleSignupAction — see the comment there
    // (docs/account-store-branch-lifecycle.md §7, hallazgo 25).
    const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://lanzate.app';
    const locale = await getLocale();

    const safeRedirect = safeAuthRedirectValue(redirectTo);
    const callbackUrl = safeRedirect
      ? `${siteUrl}/auth/callback?locale=${locale}&redirect=${encodeURIComponent(safeRedirect)}`
      : `${siteUrl}/auth/callback?locale=${locale}`;

    const { error: resendError } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: {
        emailRedirectTo: callbackUrl,
      },
    });

    if (resendError) {
      console.error('[handleResendSignupConfirmationAction] Resend error:', resendError);
      if (resendError.status === 429) {
        const match = resendError.message.match(/after (\d+) seconds/i);
        const seconds = match ? parseInt(match[1], 10) : RESEND_COOLDOWN_S;
        return formatError(AUTH_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED, { seconds });
      }
      throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
    }

    return formatSuccess(AUTH_SUCCESS_MESSAGES.RESEND_SIGNUP_CONFIRMATION, null);
  });
}
