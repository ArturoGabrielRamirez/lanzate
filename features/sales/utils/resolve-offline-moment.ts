import { OFFLINE_CLOCK_TOLERANCE_MS, OFFLINE_REPLAY_WINDOW_MS } from '@/features/sales/constants/pos-order'
import type { OfflineMoment } from '@/features/sales/types/pos-order-rules.types'

/**
 * Resolve Offline Moment
 *
 * Validates the `offlineQueuedAt` marker the offline queue attaches when it
 * replays a sale that was charged at the counter without connection. The
 * schema already rejects a marker that is not a valid date (M7).
 *
 * - No marker → normal sale, evaluated and dated now.
 * - Ahead of now by up to OFFLINE_CLOCK_TOLERANCE_MS (5 min) → taken as now.
 * - Further ahead → device clock wrong: evaluated and dated now, flagged clockAheadAt.
 * - Older than OFFLINE_REPLAY_WINDOW_MS (72 h) → evaluated and dated now, flagged
 *   tooOld; the device's moment stays in queuedAt for the record.
 * - Otherwise → campaigns evaluated, and the sale dated, at the moment it happened.
 */
export function resolveOfflineMoment(offlineQueuedAt: string | undefined | null, now: Date = new Date()): OfflineMoment {
  const base = { at: now, placedAt: now, tooOld: false, clockAheadAt: null }
  if (!offlineQueuedAt) return { ...base, offline: false, queuedAt: null }

  const queuedAt = new Date(offlineQueuedAt)
  if (Number.isNaN(queuedAt.getTime())) return { ...base, offline: true, queuedAt: null }

  if (queuedAt > now) {
    if (queuedAt.getTime() - now.getTime() <= OFFLINE_CLOCK_TOLERANCE_MS) return { ...base, offline: true, queuedAt: now }
    return { ...base, offline: true, queuedAt: null, clockAheadAt: queuedAt }
  }

  if (now.getTime() - queuedAt.getTime() > OFFLINE_REPLAY_WINDOW_MS) {
    return { ...base, offline: true, queuedAt, tooOld: true }
  }

  return { ...base, offline: true, at: queuedAt, placedAt: queuedAt, queuedAt }
}
