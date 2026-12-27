/**
 * Deletion Types
 *
 * All TypeScript types for the account deletion feature.
 * Imported by actions, services, data layer, utils, and UI components.
 * No inline types anywhere — everything imports from this file.
 */

// ── Domain value types ────────────────────────────────────────────────────────

/**
 * The lifecycle actions recorded in UserDeletionLog.
 * AUTH_USER_PURGED marks that the Supabase Auth user was deleted —
 * written both by the browser-triggered finalizeAccountDeletionAction and
 * by the server-to-server purge-anonymized-auth-users cron, so each only
 * processes users that don't have one yet.
 */
export type UserDeletionLogAction = 'REQUEST' | 'CANCEL' | 'EXECUTE' | 'AUTH_USER_PURGED';

/**
 * Visual urgency level derived from time remaining.
 * Used by the countdown hook and countdown UI component.
 *
 * Thresholds:
 *   normal   > 14 days
 *   warning  7–14 days
 *   orange   1–7 days
 *   critical < 1 day
 *   alarm    < 60 minutes
 */
export type DeletionUrgencyLevel = 'normal' | 'warning' | 'orange' | 'critical' | 'alarm';

// ── Computed status ───────────────────────────────────────────────────────────

/**
 * The full deletion status object returned by getDeletionStatusAction
 * and computed by calculateDeletionStatus.
 */
export interface DeletionStatus {
  isDeletionRequested: boolean;
  deletionRequestedAt: Date | null;
  deletionScheduledAt: Date | null;
  deletionReason: string | null;
  /** True when now < deletionScheduledAt and not cancelled and not anonymized */
  canCancel: boolean;
  /** Full days remaining until scheduled deletion (ceil) */
  daysRemaining: number;
  /** Full minutes remaining until scheduled deletion (ceil) */
  minutesRemaining: number;
  isAnonymized: boolean;
  anonymizedAt: Date | null;
  /** accountLockedUntil — the GDPR legal retention end date */
  legalRetentionUntil: Date | null;
}

/**
 * Subset of the User row selected for deletion status calculation.
 * Returned by getUserForDeletionData.
 */
export interface UserDeletionStatusData {
  id: string;
  deletionRequestedAt: Date | null;
  deletionScheduledAt: Date | null;
  deletionReason: string | null;
  isDeletionCancelled: boolean;
  isAnonymized: boolean;
  anonymizedAt: Date | null;
  accountLockedUntil: Date | null;
}

// ── Countdown ─────────────────────────────────────────────────────────────────

/**
 * The broken-down time remaining returned by the useCountdown hook.
 */
export interface CountdownTimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/** Return shape of the useCountdown hook. */
export interface UseCountdownReturn {
  timeLeft: CountdownTimeLeft;
  isExpired: boolean;
  urgencyLevel: DeletionUrgencyLevel;
}

/** Options for the useDeletionPoll hook. */
export interface UseDeletionPollOptions {
  /** Whether a deletion is currently requested — polling only runs when true. */
  isDeletionRequested: boolean;
  /** Called when polling returns an updated DeletionStatus. */
  onStatusUpdate: (status: DeletionStatus) => void;
  /** Called once when polling detects isAnonymized = true. */
  onAnonymized: () => void;
}

/**
 * Step state for the DeleteConfirmationDialog.
 * 'form' = initial fields; 'otp' = OTP entry (OAuth-only flow).
 */
export type DeleteDialogStep = 'form' | 'otp';

/** Props for the internal TimeBlock sub-component in DeletionCountdown. */
export interface TimeBlockProps {
  value: number;
  label: string;
  urgencyLevel: DeletionUrgencyLevel;
}

// ── Service layer return types ────────────────────────────────────────────────

/** Returned by requestDeletionService after the deletion is scheduled. */
export interface RequestDeletionResult {
  deletionRequestedAt: Date;
  deletionScheduledAt: Date;
}

/** Returned by cancelDeletionService after the deletion is cancelled. */
export interface CancelDeletionResult {
  cancelledAt: Date;
  isDeletionCancelled: true;
}

// ── Action inputs (validated by Yup in the action layer) ─────────────────────

/**
 * Input to requestDeletionAction.
 *
 * confirmValue is:
 *   - the user's current password for email/password accounts
 *   - the signed token returned by verifyOtpAction for OAuth-only accounts
 */
export interface RequestDeletionInput {
  reason: string;
  confirmValue: string;
}

/**
 * Input to cancelDeletionAction.
 */
export interface CancelDeletionInput {
  reason?: string;
}

// ── Service layer inputs ──────────────────────────────────────────────────────

/**
 * Parameters passed to requestDeletionService after action-layer validation.
 *
 * `additionalData` lets a caller merge extra fields into the SAME REQUEST
 * log entry this service already writes — e.g. the Facebook data-deletion
 * webhook attaches its `confirmation_code`. It must never write a second,
 * separate log row of its own: cancelDeletionService recovers
 * `storefrontDisabledStoreIds` from the request log, and a second row
 * without that field becomes indistinguishable from "nothing to restore"
 * (see docs/account-store-branch-lifecycle.md §7, the storefrontEnabled bug).
 */
export interface RequestDeletionServiceInput {
  reason: string;
  ipAddress: string;
  userAgent: string;
  additionalData?: Record<string, unknown>;
}

/**
 * Parameters passed to cancelDeletionService after action-layer validation.
 */
export interface CancelDeletionServiceInput {
  reason?: string;
  ipAddress: string;
  userAgent: string;
}

// ── Data layer types ──────────────────────────────────────────────────────────

/**
 * Partial set of User deletion fields accepted by updateUserDeletionData.
 * All fields are optional to allow targeted updates.
 */
export interface DeletionUpdateFields {
  deletionRequestedAt?: Date | null;
  deletionScheduledAt?: Date | null;
  deletionReason?: string | null;
  deletionIpAddress?: string | null;
  deletionUserAgent?: string | null;
  isDeletionCancelled?: boolean;
  deletionCancelledAt?: Date | null;
  deletionCancelledReason?: string | null;
  isAnonymized?: boolean;
  anonymizedAt?: Date | null;
  accountLockedUntil?: Date | null;
}

/**
 * Input to createDeletionLogData.
 */
export interface CreateDeletionLogInput {
  userId: string;
  action: UserDeletionLogAction;
  reason?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  additionalData?: Record<string, unknown> | null;
}

// ── UI component prop types ───────────────────────────────────────────────────

/**
 * Props for the DeletionCountdown component.
 */
export interface DeletionCountdownProps {
  /** The UTC date when the account will be permanently deleted. */
  deletionScheduledAt: Date;
  /** Called when the user clicks "Cancel deletion". */
  onCancelClick: () => void;
  /** Called once when the countdown reaches zero. */
  onExpired?: () => void;
}

/**
 * Props for the DeleteConfirmationDialog component.
 *
 * `hasPassword` determines which confirmation flow is shown:
 *   true  — single-step: reason + password
 *   false — two-step: reason + email → OTP
 */
export interface DeleteConfirmationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasPassword: boolean;
  /** Called after the deletion has been scheduled successfully. */
  onSuccess: () => void;
}

/**
 * Props for the CancelDeletionDialog component.
 */
export interface CancelDeletionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after the deletion has been cancelled successfully. */
  onSuccess: () => void;
}

// ── Deletion status page ──────────────────────────────────────────────────────

/**
 * The three possible states for a public deletion-status lookup.
 * Returned by getDeletionStateByCodeData.
 */
export type DeletionState = 'not-found' | 'pending' | 'completed';

/**
 * Props for the public DeletionStatusPage.
 */
export interface DeletionStatusPageProps {
  searchParams: Promise<{ id?: string }>;
}
