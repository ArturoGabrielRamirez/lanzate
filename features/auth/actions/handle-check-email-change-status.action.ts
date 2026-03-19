'use server';

import { revalidatePath } from 'next/cache';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { checkEmailChangeStatusService } from '@/features/auth/services';
import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

export async function handleCheckEmailChangeStatusAction() {
  return actionWrapper(async () => {
    const { authUser, dbUser } = await requireAuth();

    const result = await checkEmailChangeStatusService(authUser, dbUser);

    if (result.status === 'completed') {
      revalidatePath('/profile/security/email');
      return formatSuccess(AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_COMPLETED, null);
    }

    if (result.status === 'expired') {
      revalidatePath('/profile/security/email');
      return formatSuccess(AUTH_ERROR_MESSAGES.EMAIL_CHANGE_EXPIRED, null);
    }

    if (result.status === 'not_found') {
      return formatSuccess(AUTH_ERROR_MESSAGES.EMAIL_CHANGE_NOT_FOUND, null);
    }

    return formatSuccess(AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_REQUEST, null);
  });
}
