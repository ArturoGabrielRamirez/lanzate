/**
 * Create Deletion Log — Data Layer
 *
 * Inserts a new UserDeletionLog entry.
 * Used for non-transactional log creation; for atomic flows the service
 * layer creates the log inside a Prisma $transaction.
 */

import { type Prisma } from '@prisma/client';

import { prisma } from '@/features/core';
import type { CreateDeletionLogInput } from '@/features/profile/types/deletion.types';

/**
 * Create a UserDeletionLog entry.
 *
 * @param entry - Log data including action type, userId, and optional metadata
 * @returns The created UserDeletionLog record
 */
export async function createDeletionLogData(entry: CreateDeletionLogInput) {
  return await prisma.userDeletionLog.create({
    data: {
      userId: entry.userId,
      action: entry.action,
      reason: entry.reason ?? null,
      ipAddress: entry.ipAddress ?? null,
      userAgent: entry.userAgent ?? null,
      // Cast to Prisma's InputJsonObject to satisfy the Json? field type.
      // null/undefined omits the field (Prisma defaults it to null).
      ...(entry.additionalData != null
        ? { additionalData: entry.additionalData as Prisma.InputJsonObject }
        : {}),
    },
  });
}
