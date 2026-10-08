/**
 * Deletion Calculator Utilities
 *
 * Pure functions for computing deletion dates and status.
 * No external I/O — safe to import in tests and both server/client contexts.
 *
 * Ported from backup/features/account/utils/deletion-calculator.ts and
 * backup/features/account/utils/deletion-helpers.ts.
 * Field names updated from snake_case to the camelCase schema used in this app.
 */

import { DELETION_CONFIG, getGracePeriod } from '@/features/profile/constants/deletion.constants';
import type { DeletionStatus, UserDeletionStatusData } from '@/features/profile/types/deletion.types';

// ── Date helpers ──────────────────────────────────────────────────────────────

/**
 * Returns the next occurrence of `hourUTC:00:00 UTC` strictly after `after`.
 * Used to align the scheduled deletion with the cron window (3 AM UTC daily).
 *
 * Examples (CRON_HOUR = 3):
 *   after = July 1 at 10:00 UTC → returns July 2 at 03:00 UTC
 *   after = July 1 at 01:00 UTC → returns July 1 at 03:00 UTC
 *   after = July 1 at 03:00 UTC → returns July 2 at 03:00 UTC (strictly after)
 */
function nextCronWindowUTC(after: Date, hourUTC: number = 3): Date {
  const candidate = new Date(after);
  candidate.setUTCHours(hourUTC, 0, 0, 0);
  if (candidate <= after) {
    candidate.setUTCDate(candidate.getUTCDate() + 1);
  }
  return candidate;
}

/**
 * Returns the scheduled deletion date from now, adding the grace period
 * configured for the current environment.
 *
 * Production : next 3 AM UTC after (now + 30 days) — aligns with the daily cron,
 *              so countdown ends exactly when the cron runs.
 * Testing    : now + 2 minutes (no rounding — keeps the test flow fast)
 */
export function calculateScheduledDeletionDate(): Date {
  const base = new Date();
  base.setTime(base.getTime() + getGracePeriod());

  if (DELETION_CONFIG.IS_TESTING_MODE) {
    return base;
  }

  return nextCronWindowUTC(base, 3);
}

/**
 * Returns the number of full days remaining until the scheduled deletion date.
 * Returns 0 when the date has already passed.
 */
export function getDaysRemaining(scheduledAt: Date | null): number {
  if (!scheduledAt) return 0;

  const now = new Date();
  const diffMs = scheduledAt.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

/**
 * Returns the number of full minutes remaining until the scheduled deletion date.
 * Returns 0 when the date has already passed.
 */
export function getMinutesRemaining(scheduledAt: Date | null): number {
  if (!scheduledAt) return 0;

  const now = new Date();
  const diffMs = scheduledAt.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60)));
}

// ── Pending-deletion predicate ───────────────────────────────────────────────

/**
 * True when a user has an active, not-yet-executed deletion request.
 *
 * Single source of truth for this three-field check — used both by the
 * private layout's own deletion gate (session user) and by
 * isStoreOwnerPendingDeletionData (a store's owner, a different user than
 * whoever is acting) so the two can't drift the way the route-pathname
 * check once did (see deletionGate.ts).
 */
export function isPendingDeletion(user: {
  deletionRequestedAt: Date | null;
  isDeletionCancelled: boolean;
  isAnonymized: boolean;
}): boolean {
  return !!user.deletionRequestedAt && !user.isDeletionCancelled && !user.isAnonymized;
}

// ── Status computation ────────────────────────────────────────────────────────

/**
 * Derives the full `DeletionStatus` object from a raw User deletion subset.
 *
 * This is the single source of truth for all deletion-related state that
 * the UI and actions consume.
 *
 * @param user - Deletion fields selected from the User row
 * @returns Typed DeletionStatus payload
 */
export function calculateDeletionStatus(user: UserDeletionStatusData): DeletionStatus {
  if (!user.deletionRequestedAt) {
    return {
      isDeletionRequested: false,
      deletionRequestedAt: null,
      deletionScheduledAt: null,
      deletionReason: null,
      canCancel: false,
      daysRemaining: 0,
      minutesRemaining: 0,
      isAnonymized: user.isAnonymized,
      anonymizedAt: null,
      legalRetentionUntil: null,
    };
  }

  const now = new Date();
  const scheduledAt = user.deletionScheduledAt;

  const daysRemaining = getDaysRemaining(scheduledAt);
  const minutesRemaining = getMinutesRemaining(scheduledAt);

  // The user can still cancel as long as the scheduled date is in the future
  // and the deletion has not already been executed.
  const canCancel =
    scheduledAt !== null &&
    now < scheduledAt &&
    !user.isDeletionCancelled &&
    !user.isAnonymized;

  return {
    isDeletionRequested: true,
    deletionRequestedAt: user.deletionRequestedAt,
    deletionScheduledAt: user.deletionScheduledAt,
    deletionReason: user.deletionReason,
    canCancel,
    daysRemaining,
    minutesRemaining,
    isAnonymized: user.isAnonymized,
    anonymizedAt: user.anonymizedAt,
    legalRetentionUntil: user.accountLockedUntil,
  };
}
