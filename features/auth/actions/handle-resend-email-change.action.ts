'use server';

import { headers } from 'next/headers';
import { getLocale } from 'next-intl/server';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { RESEND_COOLDOWN_S } from '@/features/auth/constants/email-change.constants';
import { findActiveEmailChangeRequestData } from '@/features/auth/data';
import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatError, formatSuccess } from '@/features/global/utils/format-response';
import { createClient } from '@/lib/supabase/server';

/**
 * Resend Email Change Server Action
 *
 * Resends the Supabase email change confirmation emails to both the old and
 * new email addresses. Requires an active EmailChangeRequest to exist.
 *
 * Flow:
 * 1. Call requireAuth() to get authUser + dbUser
 * 2. Find active EmailChangeRequest — must exist
 * 3. If no active request: throw EMAIL_CHANGE_NOT_FOUND error
 * 4. Call supabase.auth.resend with type='email_change' and the current auth email
 * 5. Return success response
 *
 * @returns ServerResponse indicating success or error
 *
 * @example
 * ```tsx
 * const result = await handleResendEmailChangeAction();
 * if (!result.hasError) {
 *   // Emails resent successfully
 * }
 * ```
 */
export async function handleResendEmailChangeAction() {
  return actionWrapper(async () => {
    const { authUser, dbUser } = await requireAuth();

    const activeRequest = await findActiveEmailChangeRequestData(dbUser.id);

    if (!activeRequest) {
      throw new Error(AUTH_ERROR_MESSAGES.EMAIL_CHANGE_NOT_FOUND);
    }

    const supabase = await createClient();
    const headersList = await headers();
    const host = headersList.get('host') ?? 'localhost:3000';
    const protocol = host.includes('localhost') ? 'http' : 'https';
    const locale = await getLocale();
    const emailRedirectTo = `${protocol}://${host}/${locale}/auth/email-confirmed?requestId=${activeRequest.id}`;

    const { error: resendError } = await supabase.auth.resend({
      type: 'email_change',
      email: authUser.email!,
      options: { emailRedirectTo },
    });

    if (resendError) {
      console.error('[handleResendEmailChangeAction] Resend error:', resendError);
      if (resendError.status === 429) {
        // Parse the exact wait seconds from Supabase's message so the client
        // can show an accurate countdown instead of a generic error toast.
        const match = resendError.message.match(/after (\d+) seconds/i);
        const seconds = match ? parseInt(match[1], 10) : RESEND_COOLDOWN_S;
        return formatError(AUTH_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED, { seconds });
      }
      throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
    }

    return formatSuccess(AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_RESENT, null);
  });
}
