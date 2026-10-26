'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { createPosOrderAction } from '@/features/sales/actions'
import { MAX_OFFLINE_SYNC_RETRIES } from '@/features/sales/constants/pos-order'
import {
  deletePendingOrder,
  listPendingOrders,
  updatePendingOrder,
} from '@/features/sales/data/pending-orders-queue.data'
import type { SyncStatus } from '@/features/sales/types/offline-queue.types'
import { computeNextRetryAt, isNonRetryableError } from '@/features/sales/utils'

export function useOfflineOrderSync() {
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null)
  const isSyncingRef = useRef(false)

  const syncOnce = useCallback(async () => {
    if (isSyncingRef.current) return
    if (typeof navigator !== 'undefined' && !navigator.onLine) return

    isSyncingRef.current = true
    try {
      const all = await listPendingOrders()
      const now = Date.now()

      const candidates = all.filter((o) => {
        const status = o.metadata.status
        if (status === 'requires_review' || status === 'syncing') return false
        if (status === 'pending') return true
        if (status === 'failed') {
          if (!o.metadata.nextRetryAt) return true
          return Date.parse(o.metadata.nextRetryAt) <= now
        }
        return false
      })

      for (const order of candidates) {
        await updatePendingOrder(order.id, {
          metadata: {
            ...order.metadata,
            status: 'syncing' satisfies SyncStatus,
            lastAttemptAt: new Date().toISOString(),
          },
        })

        // Mark the replay as an offline sale charged at the counter at `timestamp`:
        // the server evaluates campaigns at that moment and records mismatches as
        // warnings instead of rejecting a sale the customer already paid for.
        const result = await createPosOrderAction({
          ...order.orderData,
          offlineQueuedAt: order.metadata.timestamp,
        })

        if (!result.hasError && result.payload?.orderId) {
          await deletePendingOrder(order.id)
          continue
        }

        const retryCount = order.metadata.retryCount + 1
        const nonRetryable = isNonRetryableError(result.message)
        const shouldRetry = !nonRetryable && retryCount <= MAX_OFFLINE_SYNC_RETRIES

        await updatePendingOrder(order.id, {
          metadata: {
            ...order.metadata,
            retryCount,
            status: shouldRetry ? ('failed' satisfies SyncStatus) : ('requires_review' satisfies SyncStatus),
            error: result.message ?? 'Sync failed',
            nextRetryAt: shouldRetry ? computeNextRetryAt(retryCount) : null,
            lastAttemptAt: new Date().toISOString(),
          },
        })
      }

      setLastSyncAt(new Date().toISOString())
    } finally {
      isSyncingRef.current = false
    }
  }, [])

  useEffect(() => {
    const handleOnline = () => {
      void syncOnce()
    }
    window.addEventListener('online', handleOnline)
    return () => window.removeEventListener('online', handleOnline)
  }, [syncOnce])

  useEffect(() => {
    const interval = window.setInterval(() => {
      void syncOnce()
    }, 5_000)
    return () => window.clearInterval(interval)
  }, [syncOnce])

  return { syncOnce, lastSyncAt }
}

