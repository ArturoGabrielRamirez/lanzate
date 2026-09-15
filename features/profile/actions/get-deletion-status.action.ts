'use server';

import { cookies } from 'next/headers';

import { requireAuth } from '@/features/auth/utils';
import {
  PROFILE_ERROR_MESSAGES,
  PROFILE_SUCCESS_MESSAGES,
} from '@/features/profile/constants';
import { getUserForDeletionData } from '@/features/profile/data/get-user-for-deletion.data';
import type { DeletionStatus } from '@/features/profile/types/deletion.types';
import { calculateDeletionStatus } from '@/features/profile/utils/deletion-calculator';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

/**
 * Get Deletion Status Server Action
 *
 * Reads the current user's deletion fields and computes the full
 * DeletionStatus object (daysRemaining, canCancel, isAnonymized, etc.).
 *
 * Intended to be called on mount by DangerZoneContainer and polled every
 * 30 seconds by useDeletionPoll while a deletion is pending.
 *
 * Flow:
 * 1. requireAuth() — get dbUser
 * 2. getUserForDeletionData — select only deletion fields
 * 3. calculateDeletionStatus — pure computation, no I/O
 * 4. Return typed DeletionStatus payload
 *
 * @returns ServerResponse<DeletionStatus> with computed status or error
 *
 * @example
 * ```ts
 * const result = await getDeletionStatusAction();
 * if (!result.hasError && result.payload) {
 *   const { isDeletionRequested, daysRemaining, isAnonymized } = result.payload;
 * }
 * ```
 */
export async function getDeletionStatusAction() {
  return actionWrapper<DeletionStatus>(async () => {
    // 1. Authenticate
    const { dbUser } = await requireAuth(PROFILE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    // 2. Read User deletion fields
    const userRow = await getUserForDeletionData(dbUser.id);

    if (!userRow) {
      throw new Error(PROFILE_ERROR_MESSAGES.DELETION_USER_NOT_FOUND);
    }

    // 3. Compute status (pure function, no I/O)
    const status = calculateDeletionStatus(userRow);

    // Sync the deletion_pending cookie with DB state so proxy enforcement works
    // after re-login (cookie may be missing if deletion was initiated in a previous session)
    const cookieStore = await cookies();
    if (status.isDeletionRequested && !status.isAnonymized) {
      cookieStore.set('deletion_pending', '1', {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 31,
      });
    } else {
      cookieStore.delete('deletion_pending');
    }

    return formatSuccess(PROFILE_SUCCESS_MESSAGES.DELETION_STATUS_FETCHED, status);
  });
}
