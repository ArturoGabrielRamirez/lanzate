/**
 * Update User Deletion — Data Layer
 *
 * Applies a partial set of deletion-related fields to a User row.
 * Used for non-transactional updates; for atomic request/cancel flows,
 * the service layer uses Prisma $transaction directly.
 */

import { prisma } from '@/features/core';
import type { DeletionUpdateFields } from '@/features/profile/types/deletion.types';

/**
 * Update deletion fields on a User row.
 *
 * @param userId - Internal database user ID (cuid)
 * @param fields - Partial set of deletion fields to update
 * @returns The updated User record
 */
export async function updateUserDeletionData(userId: string, fields: DeletionUpdateFields) {
  return await prisma.user.update({
    where: { id: userId },
    data: fields,
  });
}
