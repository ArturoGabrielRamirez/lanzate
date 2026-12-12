import type { OfflineRecentSyncedItem } from '@/features/offline/types/offline-storage.types'
import type { OfflineQueueState } from '@/features/sales/types/offline-queue.types'

export interface OfflineQueueContextValue {
  /** The queue as the POS reads it (`usePosOfflineQueue`): sales and shift operations, retry and discard. */
  queue: OfflineQueueState
  /** The last upload (or the access revalidation) answered "not signed in". Cleared by the next successful upload. */
  needsLogin: boolean
  /** ISO moment of the last upload that went through in this session of the page, or `null`. */
  lastSyncedAt: string | null
  /** What went up in the last 24 hours (newest first, at most 20). */
  recentSynced: OfflineRecentSyncedItem[]
  /** Store the POS has selected, or `null` outside the POS. */
  activeStoreId: string | null
  /** The POS tells which store is selected (and `null` when it unmounts): with one the sync uses `selected`. */
  setActiveStoreId: (storeId: string | null) => void
  /** The access revalidation found the session expired. */
  markNeedsLogin: () => void
  /** A later access revalidation answered well: the session is back, the mark goes away. */
  clearNeedsLogin: () => void
}
