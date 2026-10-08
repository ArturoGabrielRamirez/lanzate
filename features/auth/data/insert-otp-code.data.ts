import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants';
import { supabaseAdmin } from '@/features/core';

export async function insertOtpCodeData(email: string, code: string, expiresAt: Date): Promise<void> {
  const { error } = await supabaseAdmin
    .from('otp_codes')
    .insert({
      email,
      code,
      expires_at: expiresAt.toISOString(),
    });

  if (error) {
    console.error('[insertOtpCodeData] Failed to insert OTP code:', error);
    throw new Error(AUTH_ERROR_MESSAGES.OTP_SEND_FAILED);
  }
}
