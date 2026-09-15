'use server';

import { AUTH_ERROR_MESSAGES, AUTH_SUCCESS_MESSAGES } from '@/features/auth/constants';
import { consumeOtpCodeData } from '@/features/auth/data/consume-otp-code.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

export async function verifyOtpAction(email: string, code: string) {
  return actionWrapper(async () => {
    const valid = await consumeOtpCodeData(email, code);

    if (!valid) {
      throw new Error(AUTH_ERROR_MESSAGES.OTP_INVALID);
    }

    return formatSuccess(AUTH_SUCCESS_MESSAGES.OTP_VERIFIED, null);
  });
}
