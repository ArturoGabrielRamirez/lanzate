'use client'

import { useContext, useMemo } from 'react'

import { OfflineQueueContext } from '@/features/offline/providers/offline-queue-context'
import type { OfflineQueueContextValue } from '@/features/offline/types/offline-queue-context.types'
import type { OfflineQueueState } from '@/features/sales/types/offline-queue.types'

/** Everything the global queue provider knows: the queue, `needsLogin`, `recentSynced` and the active store. */
export function useOfflineQueue(): OfflineQueueContextValue {
  return useContext(OfflineQueueContext)
}

/**
 * The queue as the POS reads it (same shape `useOfflineOrderSync` returned when the POS owned it) and the setter it
 * uses to tell the provider which store is selected.
 */
export function usePosOfflineQueue(): OfflineQueueState & { setActiveStoreId: (storeId: string | null) => void } {
  const { queue, setActiveStoreId } = useContext(OfflineQueueContext)

  return useMemo(() => ({ ...queue, setActiveStoreId }), [queue, setActiveStoreId])
}
