'use server';

import { AUTH_ERROR_MESSAGES, AUTH_SUCCESS_MESSAGES } from '@/features/auth/constants';
import { consumeOtpCodeData } from '@/features/auth/data/consume-otp-code.data';
import { issueOtpVerificationToken } from '@/features/auth/utils/otp-verification-token';
import { requireAuth } from '@/features/auth/utils/require-auth';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

/**
 * Verifies the code against the CALLER's own authenticated email (never a
 * client-supplied one — same reasoning as sendOtpAction) and, on success,
 * returns a short-lived signed token binding "OTP verified" to that exact
 * email. The caller (requestDeletionAction) checks the token's embedded
 * email against its own authUser.email before trusting it as proof.
 */
export async function verifyOtpAction(code: string) {
  return actionWrapper(async () => {
    const { authUser } = await requireAuth();
    const email = authUser.email!;

    const valid = await consumeOtpCodeData(email, code);

    if (!valid) {
      throw new Error(AUTH_ERROR_MESSAGES.OTP_INVALID);
    }

    const token = issueOtpVerificationToken(email);

    return formatSuccess(AUTH_SUCCESS_MESSAGES.OTP_VERIFIED, { token });
  });
}
