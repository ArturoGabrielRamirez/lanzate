/**
 * Get Deletion State By Confirmation Code — Data Layer
 *
 * Used by the public /deletion-status page (Facebook data-deletion callback).
 * No authentication required — the confirmation code acts as a token.
 *
 * Looks up the UserDeletionLog entry whose additionalData contains the
 * confirmation_code, then checks whether an EXECUTE log exists for that user
 * to determine if anonymization has already run.
 */

import { prisma } from '@/features/core';
import type { DeletionState } from '@/features/profile/types/deletion.types';

/**
 * Resolves the deletion state for a given Facebook confirmation code.
 *
 * @param confirmationCode - The code stored in UserDeletionLog.additionalData.confirmation_code
 * @returns 'not-found' | 'pending' | 'completed'
 */
export async function getDeletionStateByCodeData(
  confirmationCode: string,
): Promise<DeletionState> {
  const referenceLog = await prisma.userDeletionLog.findFirst({
    where: {
      additionalData: {
        path: ['confirmation_code'],
        equals: confirmationCode,
      },
    },
    select: { userId: true },
  });

  if (!referenceLog) return 'not-found';

  const executeLog = await prisma.userDeletionLog.findFirst({
    where: {
      userId: referenceLog.userId,
      action: 'EXECUTE',
    },
    select: { id: true },
  });

  return executeLog ? 'completed' : 'pending';
}
