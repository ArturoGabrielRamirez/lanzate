import { createContext } from 'react'

import type { OfflineQueueContextValue } from '@/features/offline/types/offline-queue-context.types'
import type { OfflineQueueState } from '@/features/sales/types/offline-queue.types'

const EMPTY_QUEUE: OfflineQueueState = {
  orders: [],
  waitingOtherOwner: 0,
  retryNow: async () => undefined,
  removeLocal: async () => undefined,
  cashShiftOperations: [],
  retryCashShiftOperationNow: async () => undefined,
  removeCashShiftOperation: async () => undefined,
  needsLogin: false,
}

/** Without the provider (a test, a page on its own) the queue is empty and the setters do nothing. */
export const DEFAULT_OFFLINE_QUEUE_CONTEXT: OfflineQueueContextValue = {
  queue: EMPTY_QUEUE,
  needsLogin: false,
  lastSyncedAt: null,
  recentSynced: [],
  activeStoreId: null,
  setActiveStoreId: () => undefined,
  markNeedsLogin: () => undefined,
  clearNeedsLogin: () => undefined,
}

export const OfflineQueueContext = createContext<OfflineQueueContextValue>(DEFAULT_OFFLINE_QUEUE_CONTEXT)
