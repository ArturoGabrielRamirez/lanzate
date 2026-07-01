/**
 * Deletion Service
 *
 * Business-logic layer for account deletion lifecycle operations.
 * Uses Prisma $transaction to guarantee atomicity for each flow.
 *
 * No auth logic here — all authentication and input validation happens
 * in the action layer above.
 */

import { prisma } from '@/features/core';
import { DELETION_CONFIG, DELETION_LOG } from '@/features/profile/constants/deletion.constants';
import type {
  CancelDeletionResult,
  CancelDeletionServiceInput,
  RequestDeletionResult,
  RequestDeletionServiceInput,
} from '@/features/profile/types/deletion.types';
import { calculateScheduledDeletionDate } from '@/features/profile/utils/deletion-calculator';

// ── Request deletion ──────────────────────────────────────────────────────────

/**
 * Schedules account deletion for a user.
 *
 * Within a single transaction:
 *   1. Updates User with deletion fields and scheduled date
 *   2. Creates a UserDeletionLog entry with action 'REQUEST'
 *
 * @param userId - Internal database user ID (cuid)
 * @param input  - Deletion reason plus network metadata collected by the action layer
 * @returns Deletion timestamps recorded in the transaction
 */
export async function requestDeletionService(
  userId: string,
  input: RequestDeletionServiceInput,
): Promise<RequestDeletionResult> {
  const { reason, ipAddress, userAgent } = input;

  const deletionRequestedAt = new Date();
  const deletionScheduledAt = calculateScheduledDeletionDate();

  if (DELETION_CONFIG.IS_TESTING_MODE) {
    console.log(
      `[requestDeletionService] Testing: deletion scheduled for ${deletionScheduledAt.toLocaleString()}`,
    );
  }

  return await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        deletionRequestedAt,
        deletionScheduledAt,
        deletionReason: reason,
        deletionIpAddress: ipAddress,
        deletionUserAgent: userAgent,
        // Reset cancellation state in case the user previously cancelled
        isDeletionCancelled: false,
        deletionCancelledAt: null,
        deletionCancelledReason: null,
      },
    });

    await tx.userDeletionLog.create({
      data: {
        userId,
        action: 'REQUEST',
        reason,
        ipAddress,
        userAgent,
        additionalData: {
          scheduledFor: deletionScheduledAt.toISOString(),
          processingMethod: DELETION_LOG.PROCESSING_METHOD,
          cronFrequency: DELETION_CONFIG.IS_TESTING_MODE
            ? DELETION_CONFIG.CRON.TESTING_FREQUENCY
            : DELETION_CONFIG.CRON.PRODUCTION_FREQUENCY,
          testingMode: DELETION_CONFIG.IS_TESTING_MODE,
          legalBasis: DELETION_LOG.LEGAL_BASIS_REQUEST,
        },
      },
    });

    return { deletionRequestedAt, deletionScheduledAt };
  });
}

// ── Cancel deletion ───────────────────────────────────────────────────────────

/**
 * Cancels a pending account deletion.
 *
 * Within a single transaction:
 *   1. Clears all deletion fields on User; sets isDeletionCancelled = true
 *   2. Creates a UserDeletionLog entry with action 'CANCEL'
 *
 * @param userId - Internal database user ID (cuid)
 * @param input  - Optional cancellation reason plus network metadata
 * @returns Cancellation timestamp and confirmation flag
 */
export async function cancelDeletionService(
  userId: string,
  input: CancelDeletionServiceInput,
): Promise<CancelDeletionResult> {
  const { reason, ipAddress, userAgent } = input;

  const cancelledAt = new Date();

  return await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        // Clear all pending deletion state
        deletionRequestedAt: null,
        deletionScheduledAt: null,
        deletionReason: null,
        deletionIpAddress: null,
        deletionUserAgent: null,
        // Record cancellation
        isDeletionCancelled: true,
        deletionCancelledAt: cancelledAt,
        deletionCancelledReason: reason ?? null,
      },
    });

    await tx.userDeletionLog.create({
      data: {
        userId,
        action: 'CANCEL',
        reason: reason ?? null,
        ipAddress,
        userAgent,
        additionalData: {
          cancelledAt: cancelledAt.toISOString(),
          processingMethod: DELETION_LOG.PROCESSING_METHOD,
          testingMode: DELETION_CONFIG.IS_TESTING_MODE,
          legalBasis: DELETION_LOG.LEGAL_BASIS_CANCEL,
        },
      },
    });

    return { cancelledAt, isDeletionCancelled: true };
  });
}
