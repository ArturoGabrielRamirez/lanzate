/**
 * Deletion Constants
 *
 * Configuration for the deferred account deletion feature.
 * All time-related values are intentionally different between dev/testing
 * and production environments so developers can exercise the full flow quickly.
 */

import type { TypographyTone } from '@/features/global/types/typography';
import type { DeletionUrgencyLevel } from '@/features/profile/types/deletion.types';

// ── Config object ─────────────────────────────────────────────────────────────

export const DELETION_CONFIG = {
  /**
   * True in any environment other than production.
   * Drives shorter grace/retention periods and more frequent cron runs.
   */
  IS_TESTING_MODE: process.env.NODE_ENV !== 'production',

  /** Grace period in production: 30 calendar days */
  GRACE_PERIOD_DAYS: 30,

  /** Grace period in testing/dev: 2 minutes (lets devs see the full flow quickly) */
  GRACE_PERIOD_MINUTES: 2,

  /** GDPR legal retention: 7 years after anonymization */
  GDPR_RETENTION_YEARS: 7,

  CRON: {
    /** Production schedule: daily at 3 AM */
    PRODUCTION_FREQUENCY: '0 3 * * *',
    /** Testing schedule: every minute */
    TESTING_FREQUENCY: '* * * * *',
  },
} as const;

/**
 * Minimum character count for the deletion reason field.
 * Shared between the Yup schema in the action and the UI counter in the modal.
 */
export const MIN_DELETION_REASON_LENGTH = 10;

/**
 * How often (ms) useDeletionPoll checks for status updates while a deletion is pending.
 */
export const DELETION_POLL_INTERVAL_MS = 30_000;

/**
 * Audit log constants written into UserDeletionLog.additionalData.
 * Centralised here so the service layer doesn't embed literal strings.
 */
export const DELETION_LOG = {
  PROCESSING_METHOD: 'supabase_pg_cron',
  LEGAL_BASIS_REQUEST: 'Article 17 GDPR - Right to erasure',
  LEGAL_BASIS_CANCEL: 'User withdrew deletion request',
} as const;

// ── Helper functions ──────────────────────────────────────────────────────────

/**
 * Returns the grace period in milliseconds for the current environment.
 *
 * Production : 30 days
 * Testing    : 2 minutes
 */
export function getGracePeriod(): number {
  return DELETION_CONFIG.IS_TESTING_MODE
    ? DELETION_CONFIG.GRACE_PERIOD_MINUTES * 60 * 1000
    : DELETION_CONFIG.GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000;
}

/**
 * Returns the GDPR legal retention period in milliseconds for the current environment.
 *
 * Production : 7 years
 * Testing    : 7 years (same — retention always mirrors legal requirement)
 */
export function getRetentionPeriod(): number {
  return DELETION_CONFIG.GDPR_RETENTION_YEARS * 365 * 24 * 60 * 60 * 1000;
}

/**
 * Text tone of the countdown digits for each urgency level: blue while there is time,
 * yellow and orange as it gets close, red in the last day. Orange and yellow share the `warning` tone.
 */
export const DELETION_URGENCY_TONE: Record<DeletionUrgencyLevel, TypographyTone> = {
  normal: 'info',
  warning: 'warning',
  orange: 'warning',
  critical: 'destructive',
  alarm: 'destructive',
};
