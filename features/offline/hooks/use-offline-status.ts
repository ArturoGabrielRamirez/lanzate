'use client'

import { useEffect, useState } from 'react'

import { SYNCED_INDICATOR_MS } from '@/features/offline/constants/offline.constants'
import { useConnectivity } from '@/features/offline/hooks/use-connectivity'
import { useOfflineQueue } from '@/features/offline/hooks/use-offline-queue'
import type { ConnectivityStatus } from '@/features/offline/types/connectivity.types'
import { deriveOfflineStatus } from '@/features/offline/utils/derive-offline-status'
import type { OfflineStatus } from '@/features/offline/utils/derive-offline-status'

export interface UseOfflineStatusResult extends OfflineStatus {
  connectivity: ConnectivityStatus
}

/**
 * The state of the global indicator: connection + queue + `needsLogin` + what went up lately. It re-renders once
 * more when the green "Se subieron N" window ends, so the indicator goes back to its resting state by itself.
 */
export function useOfflineStatus(): UseOfflineStatusResult {
  const { status: connectivity } = useConnectivity()
  const { queue, needsLogin, recentSynced, lastSyncedAt } = useOfflineQueue()
  const [now, setNow] = useState(() => new Date())

  // Moment of the upload to re-evaluate: the end of the green window of the newest item.
  useEffect(() => {
    if (!lastSyncedAt) return

    setNow(new Date())
    const remaining = Date.parse(lastSyncedAt) + SYNCED_INDICATOR_MS - Date.now()
    if (remaining <= 0) return

    const timer = setTimeout(() => setNow(new Date()), remaining + 50)

    return () => clearTimeout(timer)
  }, [lastSyncedAt])

  const status = deriveOfflineStatus({
    connectivity,
    orders: queue.orders,
    cashShiftOperations: queue.cashShiftOperations ?? [],
    waitingOtherOwner: queue.waitingOtherOwner,
    needsLogin,
    recentSynced,
    now,
  })

  return { ...status, connectivity }
}
