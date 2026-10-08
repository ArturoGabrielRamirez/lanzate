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
import { PROFILE_ERROR_MESSAGES } from '@/features/profile/constants/messages';
import { hasOpenOrdersAcrossOwnedStoresData } from '@/features/profile/data/has-open-orders-across-owned-stores.data';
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
  const { reason, ipAddress, userAgent, additionalData: extraLogData } = input;

  // Block the request at the source instead of silently abandoning open
  // orders 30 days later when the force-close cron finds no owner left to
  // resolve them. Account-wide: if ANY of the user's stores has something
  // pending, the whole deletion is blocked — no partial deletion.
  if (await hasOpenOrdersAcrossOwnedStoresData(userId)) {
    throw new Error(PROFILE_ERROR_MESSAGES.DELETION_HAS_OPEN_ORDERS);
  }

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

    // Stop new online orders on every store this user owns, immediately —
    // there's no owner left to supervise them if the deletion goes through.
    // Only touch stores that are currently enabled: a store the owner had
    // already hidden for their own reasons (seasonal closure, etc.) must
    // stay hidden if the deletion is later cancelled, not get silently
    // reopened — so we record exactly which ones we disabled here and
    // restore only those on cancellation (see cancelDeletionService).
    const storesToDisable = await tx.store.findMany({
      where: { ownerId: userId, deletedAt: null, storefrontEnabled: true },
      select: { id: true },
    });
    const storefrontDisabledStoreIds = storesToDisable.map((s) => s.id);

    if (storefrontDisabledStoreIds.length > 0) {
      await tx.store.updateMany({
        where: { id: { in: storefrontDisabledStoreIds } },
        data: { storefrontEnabled: false },
      });
    }

    await tx.userDeletionLog.create({
      data: {
        userId,
        action: 'REQUEST',
        reason,
        ipAddress,
        userAgent,
        additionalData: {
          // Caller-supplied metadata (e.g. the Facebook webhook's
          // confirmation_code) goes first so none of the fields below —
          // especially storefrontDisabledStoreIds, which
          // cancelDeletionService depends on — can ever be overridden by it.
          ...extraLogData,
          scheduledFor: deletionScheduledAt.toISOString(),
          processingMethod: DELETION_LOG.PROCESSING_METHOD,
          cronFrequency: DELETION_CONFIG.IS_TESTING_MODE
            ? DELETION_CONFIG.CRON.TESTING_FREQUENCY
            : DELETION_CONFIG.CRON.PRODUCTION_FREQUENCY,
          testingMode: DELETION_CONFIG.IS_TESTING_MODE,
          legalBasis: DELETION_LOG.LEGAL_BASIS_REQUEST,
          storefrontDisabledStoreIds,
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

    // Restore storefrontEnabled only on the stores requestDeletionService
    // itself disabled — never on stores that were already hidden for the
    // owner's own reasons before the deletion request.
    //
    // Must read the EARLIEST REQUEST log of the CURRENT cycle (i.e. the one
    // right after the most recent CANCEL, if any) — not the most recent
    // REQUEST log. The only legitimate way requestDeletionService runs more
    // than once while already pending is the Facebook data-deletion webhook
    // retrying (see requestDeletionService's docstring): by the second call
    // every store is already disabled, so it logs an EMPTY
    // storefrontDisabledStoreIds. Picking "most recent" would pick that
    // empty retry log instead of the one that actually recorded which
    // stores got disabled, silently defeating the restore below
    // (docs/account-store-branch-lifecycle.md §7).
    const lastCancelLog = await tx.userDeletionLog.findFirst({
      where: { userId, action: 'CANCEL' },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });

    const currentCycleRequestLog = await tx.userDeletionLog.findFirst({
      where: {
        userId,
        action: 'REQUEST',
        ...(lastCancelLog ? { createdAt: { gt: lastCancelLog.createdAt } } : {}),
      },
      orderBy: { createdAt: 'asc' },
      select: { additionalData: true },
    });
    const storefrontDisabledStoreIds = Array.isArray(
      (currentCycleRequestLog?.additionalData as { storefrontDisabledStoreIds?: unknown })?.storefrontDisabledStoreIds,
    )
      ? ((currentCycleRequestLog!.additionalData as { storefrontDisabledStoreIds: string[] }).storefrontDisabledStoreIds)
      : [];

    if (storefrontDisabledStoreIds.length > 0) {
      await tx.store.updateMany({
        where: { id: { in: storefrontDisabledStoreIds }, deletedAt: null },
        data: { storefrontEnabled: true },
      });
    }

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
