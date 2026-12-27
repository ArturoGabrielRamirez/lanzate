import { OFFLINE_SYNCING_STALE_MS } from '@/features/sales/constants/pos-order'
import type {
  PendingOrder,
  SelectSyncCandidatesOptions,
  SyncCandidates,
} from '@/features/sales/types/offline-queue.types'

/**
 * Select Sync Candidates
 *
 * Which queued sales to send now:
 * - only sales of the current cashier and store (legacy sales without owner
 *   count as the current ones); the rest are counted as waiting. With
 *   `storeScope: 'any'` (outside the POS) the store does not matter: every sale
 *   of the cashier is picked;
 * - pending sales, and failed sales whose retry time is due;
 * - sales stuck in "syncing" for more than OFFLINE_SYNCING_STALE_MS (the tab
 *   closed mid-send) are recovered.
 * Sales in review are never picked automatically.
 */
export function selectSyncCandidates(
  orders: PendingOrder[],
  { now, userId, storeId, storeScope = 'selected' }: SelectSyncCandidatesOptions,
): SyncCandidates {
  const toSync: PendingOrder[] = []
  let waitingOtherOwner = 0

  for (const order of orders) {
    const ownerUser = order.userId && order.userId !== 'unknown' ? order.userId : null
    const ownerStore = order.storeId ?? null
    const isMine = (!ownerUser || ownerUser === userId) && (storeScope === 'any' || !ownerStore || ownerStore === storeId)

    if (!isMine) {
      if (order.metadata.status !== 'requires_review') waitingOtherOwner++
      continue
    }

    const { status, nextRetryAt, lastAttemptAt } = order.metadata
    if (status === 'pending') {
      toSync.push(order)
    } else if (status === 'failed' && (!nextRetryAt || Date.parse(nextRetryAt) <= now.getTime())) {
      toSync.push(order)
    } else if (
      status === 'syncing' &&
      (!lastAttemptAt || now.getTime() - Date.parse(lastAttemptAt) > OFFLINE_SYNCING_STALE_MS)
    ) {
      toSync.push(order)
    }
  }

  return { toSync, waitingOtherOwner }
}
