'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { createPosOrderAction } from '@/features/sales/actions'
import { OFFLINE_QUEUE_CHANGED_EVENT, OFFLINE_SYNC_LOCK_NAME } from '@/features/sales/constants/offline-queue'
import { POS_SALE_COMPLETED_EVENT } from '@/features/sales/constants/pos'
import {
  deletePendingOrder,
  listPendingOrders,
  updatePendingOrder,
} from '@/features/sales/data/pending-orders-queue.data'
import type {
  OfflineQueueState,
  PendingOrder,
  SyncAttemptOutcome,
  SyncStatus,
} from '@/features/sales/types/offline-queue.types'
import { computeNextRetryAt } from '@/features/sales/utils'
import { classifySyncError } from '@/features/sales/utils/classify-sync-error'
import { getQueueOwnerId } from '@/features/sales/utils/get-queue-owner-id'
import { selectSyncCandidates } from '@/features/sales/utils/select-sync-candidates'

const SYNC_INTERVAL_MS = 5_000

/**
 * useOfflineOrderSync
 *
 * Uploads the sales the POS charged without connection (IndexedDB queue):
 * - only sales of the logged-in cashier and the selected store; others wait;
 * - pending sales, failed sales whose retry is due, and sales left "syncing"
 *   when a tab closed mid-send (selectSyncCandidates);
 * - a send that throws (no server response) or returns a retryable error goes
 *   back to "failed" with backoff — forever; only problems retrying cannot fix
 *   go to "requires_review" (classifySyncError);
 * - one tab at a time (Web Locks API, when available — server idempotency still
 *   prevents duplicates if two tabs race).
 *
 * Each replay carries offlineQueuedAt so the server evaluates campaigns at the
 * moment of the sale and records warnings instead of rejecting (point 4).
 */
export function useOfflineOrderSync(storeId: string | null): OfflineQueueState {
  const [orders, setOrders] = useState<PendingOrder[]>([])
  const [waitingOtherOwner, setWaitingOtherOwner] = useState(0)
  const isSyncingRef = useRef(false)
  const storeIdRef = useRef(storeId)
  useEffect(() => {
    storeIdRef.current = storeId
  })

  const refreshState = useCallback(async (userId: string | null) => {
    const all = await listPendingOrders().catch(() => [] as PendingOrder[])
    const currentStore = storeIdRef.current
    const mine = all.filter(
      (o) =>
        (!o.userId || o.userId === 'unknown' || o.userId === userId) &&
        (!o.storeId || o.storeId === currentStore),
    )
    setOrders(mine)
    setWaitingOtherOwner(
      selectSyncCandidates(all, { now: new Date(), userId, storeId: currentStore }).waitingOtherOwner,
    )
  }, [])

  const runSync = useCallback(async () => {
    const userId = await getQueueOwnerId()

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await refreshState(userId)
      return
    }

    const all = await listPendingOrders().catch(() => [] as PendingOrder[])
    const { toSync } = selectSyncCandidates(all, { now: new Date(), userId, storeId: storeIdRef.current })
    let uploaded = 0

    for (const order of toSync) {
      await updatePendingOrder(order.id, {
        metadata: { ...order.metadata, status: 'syncing' satisfies SyncStatus, lastAttemptAt: new Date().toISOString() },
      })

      let outcome: SyncAttemptOutcome
      try {
        const result = await createPosOrderAction({ ...order.orderData, offlineQueuedAt: order.metadata.timestamp })
        if (!result.hasError && result.payload?.orderId) {
          await deletePendingOrder(order.id)
          uploaded += 1
          continue
        }
        outcome = { kind: 'response', message: result.message }
      } catch {
        // No server response (connection dropped mid-send, server unreachable)
        outcome = { kind: 'no-response' }
      }

      const retryCount = order.metadata.retryCount + 1
      const decision = classifySyncError(outcome)
      await updatePendingOrder(order.id, {
        metadata: {
          ...order.metadata,
          retryCount,
          status: decision === 'retry' ? ('failed' satisfies SyncStatus) : ('requires_review' satisfies SyncStatus),
          error: outcome.kind === 'response' ? (outcome.message ?? null) : null,
          nextRetryAt: decision === 'retry' ? computeNextRetryAt(retryCount) : null,
          lastAttemptAt: new Date().toISOString(),
        },
      })
    }

    await refreshState(userId)
    // The uploaded sales now exist on the server: the "últimas ventas" lists reload (R-11)
    if (uploaded > 0) window.dispatchEvent(new Event(POS_SALE_COMPLETED_EVENT))
  }, [refreshState])

  const syncOnce = useCallback(async () => {
    if (isSyncingRef.current) return
    isSyncingRef.current = true
    try {
      // One tab syncs at a time; if another tab holds the lock, skip this round
      if (typeof navigator !== 'undefined' && 'locks' in navigator) {
        await navigator.locks.request(OFFLINE_SYNC_LOCK_NAME, { ifAvailable: true }, async (lock) => {
          if (lock) await runSync()
          else await refreshState(await getQueueOwnerId())
        })
      } else {
        await runSync()
      }
    } finally {
      isSyncingRef.current = false
    }
  }, [runSync, refreshState])

  useEffect(() => {
    void syncOnce()
  }, [storeId, syncOnce])

  useEffect(() => {
    const handleOnline = () => {
      void syncOnce()
    }
    window.addEventListener('online', handleOnline)
    window.addEventListener(OFFLINE_QUEUE_CHANGED_EVENT, handleOnline)
    const interval = window.setInterval(handleOnline, SYNC_INTERVAL_MS)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener(OFFLINE_QUEUE_CHANGED_EVENT, handleOnline)
      window.clearInterval(interval)
    }
  }, [syncOnce])

  const retryNow = useCallback(
    async (id: string) => {
      const order = (await listPendingOrders()).find((o) => o.id === id)
      if (!order) return
      await updatePendingOrder(id, {
        metadata: { ...order.metadata, status: 'failed' satisfies SyncStatus, nextRetryAt: null, error: null },
      })
      await syncOnce()
    },
    [syncOnce],
  )

  const removeLocal = useCallback(
    async (id: string) => {
      await deletePendingOrder(id)
      await refreshState(await getQueueOwnerId())
    },
    [refreshState],
  )

  return { orders, waitingOtherOwner, retryNow, removeLocal }
}
