import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages'
import type { SyncAttemptOutcome, SyncErrorDecision } from '@/features/sales/types/offline-queue.types'

/** Answers a retry can fix: the session, a lock that timed out, and the two-registers race of one person. */
const RETRYABLE_MESSAGES: string[] = [
  CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED,
  CASH_REGISTERS_ERROR_MESSAGES.BUSY,
  CASH_REGISTERS_ERROR_MESSAGES.SHIFT_ALREADY_OPEN,
]

/**
 * Classify Cash Shift Sync Error
 *
 * Cash registers stage 19 (spec §4.16): what to do with a queued shift
 * operation after a failed upload. Unlike a sale, whose unknown errors are
 * retried, a shift operation goes to review on any answer the server gives
 * except the retryable ones above: the server never rejects a clash (it
 * records a `CONFLICT`) nor a store in "Sin cajas" (it answers "not
 * applied"), so an error is a real problem — no permission, the branch or
 * the register gone, a shift closed by someone else meanwhile.
 * No answer at all (no connection, server down) is always retried.
 */
export function classifyCashShiftSyncError(outcome: SyncAttemptOutcome): SyncErrorDecision {
  if (outcome.kind === 'no-response') return 'retry'
  const message = outcome.message ?? ''
  if (!message || RETRYABLE_MESSAGES.includes(message)) return 'retry'
  return 'review'
}
