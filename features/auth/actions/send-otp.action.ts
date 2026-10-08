'use server';

import { AUTH_SUCCESS_MESSAGES } from '@/features/auth/constants';
import { insertOtpCodeData } from '@/features/auth/data/insert-otp-code.data';
import { generateOtpCode } from '@/features/auth/utils/generate-otp-code';
import { requireAuth } from '@/features/auth/utils/require-auth';
import { OtpEmail } from '@/features/global/components/email-templates';
import { sendEmail } from '@/features/global/services/email.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

/**
 * Sends an OTP to the CALLER's own authenticated email — never a
 * client-supplied address. Letting the caller name an arbitrary email
 * would let anyone with a hijacked session verify an OTP against an inbox
 * they control, then present that proof against a different account.
 */
export async function sendOtpAction() {
  return actionWrapper(async () => {
    const { authUser } = await requireAuth();
    const email = authUser.email!;

    const code = generateOtpCode();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await insertOtpCodeData(email, code, expiresAt);

    await sendEmail({
      to: email,
      subject: 'Tu código de verificación — Lanzate',
      react: OtpEmail({ email, code }),
    }).catch((e) => {
      console.error('[sendOtpAction] Email send error:', e);
    });

    return formatSuccess(AUTH_SUCCESS_MESSAGES.OTP_SENT, { email });
  });
}
