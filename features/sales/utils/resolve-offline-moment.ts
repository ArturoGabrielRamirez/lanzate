import { OFFLINE_REPLAY_WINDOW_MS } from '@/features/sales/constants/pos-order'
import type { OfflineMoment } from '@/features/sales/types/pos-order-rules.types'

/**
 * Resolve Offline Moment
 *
 * Validates the `offlineQueuedAt` marker the offline queue attaches when it
 * replays a sale that was charged at the counter without connection.
 *
 * - No marker → normal sale, evaluated now.
 * - Invalid or future marker → offline sale, evaluated now, no real moment kept.
 * - Older than OFFLINE_REPLAY_WINDOW_MS (72 h) → offline sale, evaluated now, flagged tooOld.
 * - Otherwise → offline sale, campaigns evaluated at the moment it happened.
 */
export function resolveOfflineMoment(offlineQueuedAt: string | undefined | null, now: Date = new Date()): OfflineMoment {
  if (!offlineQueuedAt) return { offline: false, at: now, queuedAt: null, tooOld: false }

  const queuedAt = new Date(offlineQueuedAt)
  if (Number.isNaN(queuedAt.getTime()) || queuedAt > now) {
    return { offline: true, at: now, queuedAt: null, tooOld: false }
  }

  if (now.getTime() - queuedAt.getTime() > OFFLINE_REPLAY_WINDOW_MS) {
    return { offline: true, at: now, queuedAt, tooOld: true }
  }

  return { offline: true, at: queuedAt, queuedAt, tooOld: false }
}
