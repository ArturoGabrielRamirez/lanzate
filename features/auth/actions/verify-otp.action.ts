'use server';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { supabaseAdmin } from '@/features/core';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

/**
 * Verify OTP Action
 *
 * Validates a submitted 6-digit code against the `otp_codes` table.
 * A code is valid only when:
 *   - It matches the email + code pair
 *   - It has not been used (`used = false`)
 *   - It has not expired (`expires_at > now()`)
 *
 * On success, the matching row is marked `used = true` to prevent reuse.
 *
 * The `otp_codes` table is managed outside of Prisma (raw SQL migration at
 * `supabase/migrations/add_otp_codes.sql`). The service-role client is used
 * to bypass Row Level Security.
 *
 * Flow:
 * 1. Query `otp_codes` for a valid row matching `email` and `code`
 * 2. If not found (invalid, expired, or already used): return typed error
 * 3. If found: update `used = true` for that row
 * 4. Return success
 *
 * @param email - The email address the OTP was sent to
 * @param code  - The 6-digit code entered by the user
 * @returns ServerResponse<void> with success or typed error
 *
 * @example
 * ```ts
 * const result = await verifyOtpAction('user@example.com', '042839');
 * if (!result.hasError) {
 *   // OTP verified — proceed with the protected operation
 * }
 * ```
 */
export async function verifyOtpAction(email: string, code: string) {
  return actionWrapper(async () => {
    // Look up a valid, unexpired, unused row matching the email + code pair
    const { data: rows, error: selectError } = await supabaseAdmin
      .from('otp_codes')
      .select('id, expires_at, used')
      .eq('email', email)
      .eq('code', code)
      .eq('used', false)
      .gt('expires_at', new Date().toISOString())
      .limit(1);

    if (selectError) {
      console.error('[verifyOtpAction] Failed to query otp_codes:', selectError);
      throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
    }

    if (!rows || rows.length === 0) {
      // Could be invalid, expired, or already used — return a generic invalid message
      // to avoid leaking which specific condition failed
      throw new Error(AUTH_ERROR_MESSAGES.OTP_INVALID);
    }

    const matchedRow = rows[0];

    // Mark the code as used to prevent replay attacks
    const { error: updateError } = await supabaseAdmin
      .from('otp_codes')
      .update({ used: true })
      .eq('id', matchedRow.id);

    if (updateError) {
      console.error('[verifyOtpAction] Failed to mark OTP as used:', updateError);
      throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
    }

    return formatSuccess(AUTH_SUCCESS_MESSAGES.OTP_VERIFIED, null);
  });
}
