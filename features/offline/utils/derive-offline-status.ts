import { SYNCED_INDICATOR_MS } from '@/features/offline/constants/offline.constants'
import type { ConnectivityStatus } from '@/features/offline/types/connectivity.types'
import type { OfflineRecentSyncedItem } from '@/features/offline/types/offline-storage.types'
import type { PendingCashShiftOperation, PendingOrder } from '@/features/sales/types/offline-queue.types'

/** Highest priority first: needsLogin > rejected > pending > synced > offline > idle. */
export type OfflineIndicatorState = 'idle' | 'offline' | 'pending' | 'synced' | 'rejected' | 'needsLogin'

export interface DeriveOfflineStatusInput {
  connectivity: ConnectivityStatus
  orders: PendingOrder[]
  cashShiftOperations: PendingCashShiftOperation[]
  /** Items of another user (or, inside the POS, of another store) waiting on this device. */
  waitingOtherOwner: number
  needsLogin: boolean
  recentSynced: OfflineRecentSyncedItem[]
  now: Date
}

export interface OfflineStatus {
  state: OfflineIndicatorState
  /** Waiting to go up (pending, retrying or syncing): not the ones in review. */
  pendingCount: number
  /** `requires_review`: the server did not accept them. */
  rejectedCount: number
  /** Uploaded in the last `SYNCED_INDICATOR_MS`. */
  syncedCount: number
  otherOwnerCount: number
  /** Without a connection (`offline` or `unreachable`): lets the screens say so even when the state is another. */
  isDisconnected: boolean
}

/**
 * The state of the global indicator, from the connection, the queue, the sign-in state and what went up lately.
 * A pending or rejected item always wins over "synced" and over "no connection": the person must see that
 * something is left to do. "Synced" lasts `SYNCED_INDICATOR_MS` after the upload.
 */
export function deriveOfflineStatus({
  connectivity,
  orders,
  cashShiftOperations,
  waitingOtherOwner,
  needsLogin,
  recentSynced,
  now,
}: DeriveOfflineStatusInput): OfflineStatus {
  const items = [...orders, ...cashShiftOperations]
  const rejectedCount = items.filter((item) => item.metadata.status === 'requires_review').length
  const pendingCount = items.length - rejectedCount
  const syncedCount = recentSynced.filter((item) => now.getTime() - Date.parse(item.syncedAt) < SYNCED_INDICATOR_MS).length
  const isDisconnected = connectivity !== 'online'

  let state: OfflineIndicatorState = 'idle'
  if (isDisconnected) state = 'offline'
  if (syncedCount > 0) state = 'synced'
  if (pendingCount > 0) state = 'pending'
  if (rejectedCount > 0) state = 'rejected'
  if (needsLogin) state = 'needsLogin'

  return { state, pendingCount, rejectedCount, syncedCount, otherOwnerCount: waitingOtherOwner, isDisconnected }
}
