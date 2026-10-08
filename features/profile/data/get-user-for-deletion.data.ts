/**
 * Get User For Deletion — Data Layer
 *
 * Reads only the deletion-related fields from the User row.
 * Used by getDeletionStatusAction to compute the current deletion status
 * without loading the full user record.
 */

import { prisma } from '@/features/core';

/**
 * Fetch User deletion fields by internal user ID.
 *
 * @param userId - Internal database user ID (cuid)
 * @returns Partial User row with deletion fields, or null if not found
 */
export async function getUserForDeletionData(userId: string) {
  return await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      deletionRequestedAt: true,
      deletionScheduledAt: true,
      deletionReason: true,
      isDeletionCancelled: true,
      isAnonymized: true,
      anonymizedAt: true,
      accountLockedUntil: true,
    },
  });
}
