import type { SyncAttemptOutcome } from '@/features/sales/types/offline-queue.types'

/**
 * Decide Checkout Failure
 *
 * After a POS confirm fails: if the server never answered (network down while
 * the browser thinks it is online, server unreachable), the sale — already
 * charged at the counter — is queued with the same clientReferenceId (server
 * idempotency prevents duplicates if it was actually created). A server answer
 * (promo ended, insufficient payment…) is shown to the cashier, never queued.
 */
export function decideCheckoutFailure(outcome: SyncAttemptOutcome): 'enqueue' | 'show-error' {
  return outcome.kind === 'no-response' ? 'enqueue' : 'show-error'
}
