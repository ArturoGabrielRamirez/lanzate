import { supabaseAdmin } from '@/features/core';
import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants';

/**
 * Validates and consumes a one-time password code in a single operation.
 *
 * Queries for a valid (unused, unexpired) row matching email + code,
 * then marks it used = true to prevent replay.
 *
 * Returns true on success, false if the code is invalid/expired/already used.
 * Throws on unexpected DB errors.
 */
export async function consumeOtpCodeData(email: string, code: string): Promise<boolean> {
  const { data: rows, error: selectError } = await supabaseAdmin
    .from('otp_codes')
    .select('id')
    .eq('email', email)
    .eq('code', code)
    .eq('used', false)
    .gt('expires_at', new Date().toISOString())
    .limit(1);

  if (selectError) {
    console.error('[consumeOtpCodeData] Failed to query otp_codes:', selectError);
    throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
  }

  if (!rows || rows.length === 0) return false;

  const { error: updateError } = await supabaseAdmin
    .from('otp_codes')
    .update({ used: true })
    .eq('id', rows[0].id);

  if (updateError) {
    console.error('[consumeOtpCodeData] Failed to mark OTP as used:', updateError);
    throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
  }

  return true;
}
