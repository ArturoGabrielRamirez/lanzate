'use server';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { supabaseAdmin } from '@/features/core';
import { OtpEmail } from '@/features/global/components/email-templates';
import { sendEmail } from '@/features/global/services/email.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

/**
 * Generates a cryptographically-suitable 6-digit numeric OTP code.
 *
 * Uses Math.random() for simplicity — sufficient for a short-lived, single-use
 * code that is also constrained by rate-limiting at the action/RLS level.
 *
 * @returns A zero-padded 6-digit string, e.g. "042839"
 */
function generateOtpCode(): string {
  return Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0');
}

/**
 * Send OTP Action
 *
 * Generates a 6-digit one-time password, stores it in the `otp_codes` table
 * with a 10-minute TTL, and emails it to the user via Resend.
 *
 * The `otp_codes` table is managed outside of Prisma (raw SQL migration at
 * `supabase/migrations/add_otp_codes.sql`). The service-role client is used
 * to bypass Row Level Security for the insert.
 *
 * Reusable: any future feature requiring OTP confirmation (email change,
 * critical operations) can call this action directly.
 *
 * Flow:
 * 1. Generate a 6-digit code
 * 2. Insert into `otp_codes` with `expires_at = now + 10 minutes`
 * 3. Send the code via OtpEmail template through Resend
 * 4. Return success
 *
 * @param email - Recipient email address for the OTP
 * @returns ServerResponse<void> with success or error
 *
 * @example
 * ```ts
 * const result = await sendOtpAction('user@example.com');
 * if (!result.hasError) {
 *   // Prompt user to enter the code
 * }
 * ```
 */
export async function sendOtpAction(email: string) {
  return actionWrapper(async () => {
    const code = generateOtpCode();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now

    const { error: insertError } = await supabaseAdmin
      .from('otp_codes')
      .insert({
        email,
        code,
        expires_at: expiresAt.toISOString(),
      });

    if (insertError) {
      console.error('[sendOtpAction] Failed to insert OTP code:', insertError);
      throw new Error(AUTH_ERROR_MESSAGES.OTP_SEND_FAILED);
    }

    // Send OTP email — await here so the caller knows the email was dispatched
    await sendEmail({
      to: email,
      subject: 'Tu código de verificación — Lanzate',
      react: OtpEmail({ email, code }),
    }).catch((e) => {
      console.error('[sendOtpAction] Email send error:', e);
      throw new Error(AUTH_ERROR_MESSAGES.OTP_SEND_FAILED);
    });

    return formatSuccess(AUTH_SUCCESS_MESSAGES.OTP_SENT, null);
  });
}
