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

import { getGracePeriod } from '@/features/profile/constants/deletion.constants';
import type { DeletionStatus, UserDeletionStatusData } from '@/features/profile/types/deletion.types';

// ── Date helpers ──────────────────────────────────────────────────────────────

/**
 * Returns the scheduled deletion date from now, adding the grace period
 * configured for the current environment.
 *
 * Production : now + 30 days
 * Testing    : now + 2 minutes
 */
export function calculateScheduledDeletionDate(): Date {
  const scheduledAt = new Date();
  scheduledAt.setTime(scheduledAt.getTime() + getGracePeriod());
  return scheduledAt;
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
