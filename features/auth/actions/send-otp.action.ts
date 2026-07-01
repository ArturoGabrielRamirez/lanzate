'use server';

import { AUTH_SUCCESS_MESSAGES } from '@/features/auth/constants';
import { insertOtpCodeData } from '@/features/auth/data/insert-otp-code.data';
import { generateOtpCode } from '@/features/auth/utils/generate-otp-code';
import { OtpEmail } from '@/features/global/components/email-templates';
import { sendEmail } from '@/features/global/services/email.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

export async function sendOtpAction(email: string) {
  return actionWrapper(async () => {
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

    return formatSuccess(AUTH_SUCCESS_MESSAGES.OTP_SENT, null);
  });
}
