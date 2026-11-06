import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import type { SyncAttemptOutcome, SyncErrorDecision } from '@/features/sales/types/offline-queue.types'

/**
 * Classify Sync Error
 *
 * What to do with a queued (offline) sale after a failed sync attempt:
 * - no server response (network down, 5xx, timeout) → retry, forever, with backoff;
 * - expired session → retry (it syncs again once the cashier logs back in);
 * - problems retrying cannot fix → review: insufficient stock, product/branch/store
 *   not found or without access, invalid data (validation keys errors.order.*);
 * - anything else (unexpected) → retry.
 *
 * Offline replays never get price/payment/minimum rejections — the server records
 * those as warnings instead (point 4). Since M6 missing stock is a warning too
 * (the goods already left); the insufficient-stock rule stays for sales a
 * server from before M6 sent to review, which "Reintentar ahora" uploads.
 */
export function classifySyncError(outcome: SyncAttemptOutcome): SyncErrorDecision {
  if (outcome.kind === 'no-response') return 'retry'

  const message = outcome.message ?? ''
  if (message === ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED) return 'retry'
  if (/insufficient stock/i.test(message)) return 'review'
  if (/variants? not found/i.test(message)) return 'review'
  if (message.startsWith('errors.store.') || message.startsWith('errors.branch.')) return 'review'
  if (message.startsWith('errors.order.')) return 'review'
  return 'retry'
}
