'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'


import { OUTSIDE_POS_STORE_SCOPE, RECENT_SYNCED_MAX } from '@/features/offline/constants/offline.constants'
import { pushRecentSynced, readRecentSynced } from '@/features/offline/data/offline-snapshots.data'
import { useConnectivity } from '@/features/offline/hooks/use-connectivity'
import { OfflineQueueContext } from '@/features/offline/providers/offline-queue-context'
import type { OfflineQueueContextValue } from '@/features/offline/types/offline-queue-context.types'
import type { OfflineRecentSyncedItem } from '@/features/offline/types/offline-storage.types'
import { captureOfflineEpoch, isEpochCurrent } from '@/features/offline/utils/offline-lifecycle'
import { useOfflineOrderSync } from '@/features/sales/hooks/use-offline-order-sync'
import { getQueueOwnerId } from '@/features/sales/utils/get-queue-owner-id'

import type { ReactNode } from 'react'

/**
 * OfflineQueueProvider
 *
 * The one instance of the upload of what was done without connection (`useOfflineOrderSync`), mounted in
 * `PrivateShell` so sales and shift operations go up from any screen and the global indicator sees them (spec 4.9).
 * Inside the POS it uploads only the selected store (the POS says which through `setActiveStoreId`); outside it,
 * `OUTSIDE_POS_STORE_SCOPE` (everything of the signed-in user, decision D1). After each upload it saves the item in
 * `queue:recentSynced` for the "Sincronizadas" list of the panel.
 */
export function OfflineQueueProvider({ children }: { children: ReactNode }) {
  const connectivity = useConnectivity()
  const [activeStoreId, setActiveStoreId] = useState<string | null>(null)
  const [markedNeedsLogin, setMarkedNeedsLogin] = useState(false)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [recentSynced, setRecentSynced] = useState<OfflineRecentSyncedItem[]>([])
  const ownerIdRef = useRef<string | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true

    // The list that survived a reload (24 h): the panel shows it from the start.
    void (async () => {
      const owner = await getQueueOwnerId()
      if (!owner || !mountedRef.current) return
      ownerIdRef.current = owner
      const saved = await readRecentSynced(owner)
      if (mountedRef.current) setRecentSynced((current) => (current.length > 0 ? current : saved))
    })().catch(() => undefined)

    return () => {
      mountedRef.current = false
    }
  }, [])

  const handleItemSynced = useCallback((itemOwnerId: string | null, item: OfflineRecentSyncedItem) => {
    setMarkedNeedsLogin(false)
    setLastSyncedAt(item.syncedAt)
    // Optimistic: the screen shows it now, the write follows.
    setRecentSynced((current) => [item, ...current.filter((entry) => entry.id !== item.id)].slice(0, RECENT_SYNCED_MAX))

    // A sign-out that starts or ends before the write must not get the database created again with this item.
    const epoch = captureOfflineEpoch()
    const isCurrent = () => isEpochCurrent(epoch)

    void (async () => {
      const owner = itemOwnerId ?? ownerIdRef.current ?? (await getQueueOwnerId())
      if (!owner || !isCurrent()) return
      ownerIdRef.current = owner
      const saved = await pushRecentSynced(owner, item, undefined, isCurrent)
      if (saved && isCurrent() && mountedRef.current) setRecentSynced(saved)
    })().catch(() => undefined)
  }, [])

  const queue = useOfflineOrderSync(activeStoreId, {
    storeScope: activeStoreId ? 'selected' : OUTSIDE_POS_STORE_SCOPE,
    onItemSynced: handleItemSynced,
  })

  const markNeedsLogin = useCallback(() => setMarkedNeedsLogin(true), [])
  const clearNeedsLogin = useCallback(() => setMarkedNeedsLogin(false), [])

  const hasQueued = queue.orders.length + (queue.cashShiftOperations?.length ?? 0) + queue.waitingOtherOwner > 0
  const { setWatchActive } = connectivity
  useEffect(() => {
    setWatchActive(hasQueued)
  }, [hasQueued, setWatchActive])

  const needsLogin = Boolean(queue.needsLogin) || markedNeedsLogin

  const value = useMemo<OfflineQueueContextValue>(
    () => ({
      queue,
      needsLogin,
      lastSyncedAt,
      recentSynced,
      activeStoreId,
      setActiveStoreId,
      markNeedsLogin,
      clearNeedsLogin,
    }),
    [queue, needsLogin, lastSyncedAt, recentSynced, activeStoreId, markNeedsLogin, clearNeedsLogin],
  )

  return <OfflineQueueContext.Provider value={value}>{children}</OfflineQueueContext.Provider>
}
