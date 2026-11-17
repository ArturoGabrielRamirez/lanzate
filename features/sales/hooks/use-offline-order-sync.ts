'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { syncOfflineCashShiftOperationAction } from '@/features/cash-registers/actions/sync-offline-cash-shift-operation.action'
import type { OfflineCashShiftOperationResult } from '@/features/cash-registers/types/cash-registers.types'
import { createPosOrderAction } from '@/features/sales/actions'
import {
  CASH_SHIFT_CLOSE_SUPERSEDED_ERROR,
  OFFLINE_QUEUE_CHANGED_EVENT,
  OFFLINE_SYNC_LOCK_NAME,
  POS_CASH_SHIFT_OPERATION_SYNCED_EVENT,
} from '@/features/sales/constants/offline-queue'
import { POS_SALE_COMPLETED_EVENT } from '@/features/sales/constants/pos'
import {
  deletePendingCashShiftOperation,
  listPendingCashShiftOperations,
  updatePendingCashShiftOperation,
} from '@/features/sales/data/pending-cash-shift-operations.data'
import {
  deletePendingOrder,
  listPendingOrders,
  updatePendingOrder,
} from '@/features/sales/data/pending-orders-queue.data'
import type {
  CashShiftOperationSyncedDetail,
  OfflineQueueState,
  OfflineSyncItem,
  PendingCashShiftOperation,
  PendingOrder,
  SyncAttemptOutcome,
  SyncErrorDecision,
  SyncStatus,
} from '@/features/sales/types/offline-queue.types'
import { computeNextRetryAt } from '@/features/sales/utils'
import { classifyCashShiftSyncError } from '@/features/sales/utils/classify-cash-shift-sync-error'
import { classifySyncError } from '@/features/sales/utils/classify-sync-error'
import { getQueueOwnerId } from '@/features/sales/utils/get-queue-owner-id'
import {
  isWaitingOnCashShift,
  planOfflineSync,
  selectCashShiftOperationCandidates,
  withRecordedCashShiftId,
} from '@/features/sales/utils/plan-offline-sync'
import { selectSyncCandidates } from '@/features/sales/utils/select-sync-candidates'

const SYNC_INTERVAL_MS = 5_000

type ItemOutcome =
  | { kind: 'done'; result?: OfflineCashShiftOperationResult }
  | { kind: 'failed'; decision: SyncErrorDecision }

/** A queued sale of this cashier and store (legacy sales without owner count as the current ones). */
function isMySale(order: PendingOrder, userId: string | null, storeId: string | null): boolean {
  return (!order.userId || order.userId === 'unknown' || order.userId === userId) && (!order.storeId || order.storeId === storeId)
}

function isMyOperation(operation: PendingCashShiftOperation, userId: string | null, storeId: string | null): boolean {
  return operation.userId === userId && operation.storeId === storeId
}

/** Tells the POS shift provider what happened to a shift operation. */
function announceCashShiftOperation(detail: CashShiftOperationSyncedDetail): void {
  window.dispatchEvent(new CustomEvent<CashShiftOperationSyncedDetail>(POS_CASH_SHIFT_OPERATION_SYNCED_EVENT, { detail }))
}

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
 *
 * Cash registers stage 19 (spec §4.16): the shift operations made without
 * connection (open, close, movement) travel in the same queue and the same
 * round, under the same lock. Without any of them on the device the sales go
 * exactly as before. With them, `planOfflineSync` orders the round by device
 * time and `isWaitingOnCashShift` holds back what depends on something of
 * its shift that did not go through yet (an opening before its sales and
 * movements, those before its close). A recorded opening gives its server id
 * to the queued items of its shift; every answer is announced to the POS
 * shift provider (`POS_CASH_SHIFT_OPERATION_SYNCED_EVENT`).
 */
export function useOfflineOrderSync(storeId: string | null): OfflineQueueState {
  const [orders, setOrders] = useState<PendingOrder[]>([])
  const [cashShiftOperations, setCashShiftOperations] = useState<PendingCashShiftOperation[]>([])
  const [waitingOtherOwner, setWaitingOtherOwner] = useState(0)
  const isSyncingRef = useRef(false)
  const storeIdRef = useRef(storeId)
  useEffect(() => {
    storeIdRef.current = storeId
  })

  const refreshState = useCallback(async (userId: string | null) => {
    const all = await listPendingOrders().catch(() => [] as PendingOrder[])
    const operations = await listPendingCashShiftOperations().catch(() => [] as PendingCashShiftOperation[])
    const currentStore = storeIdRef.current
    setOrders(all.filter((o) => isMySale(o, userId, currentStore)))
    setCashShiftOperations(operations.filter((o) => isMyOperation(o, userId, currentStore)))
    setWaitingOtherOwner(
      selectSyncCandidates(all, { now: new Date(), userId, storeId: currentStore }).waitingOtherOwner,
    )
  }, [])

  const syncSale = useCallback(async (order: PendingOrder): Promise<ItemOutcome> => {
    await updatePendingOrder(order.id, {
      metadata: { ...order.metadata, status: 'syncing' satisfies SyncStatus, lastAttemptAt: new Date().toISOString() },
    })

    let outcome: SyncAttemptOutcome
    try {
      const result = await createPosOrderAction({ ...order.orderData, offlineQueuedAt: order.metadata.timestamp })
      if (!result.hasError && result.payload?.orderId) {
        await deletePendingOrder(order.id)
        return { kind: 'done' }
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
    return { kind: 'failed', decision }
  }, [])

  const syncCashShiftOperation = useCallback(async (operation: PendingCashShiftOperation): Promise<ItemOutcome> => {
    await updatePendingCashShiftOperation(operation.id, {
      metadata: { ...operation.metadata, status: 'syncing' satisfies SyncStatus, lastAttemptAt: new Date().toISOString() },
    })

    let outcome: SyncAttemptOutcome
    try {
      const response = await syncOfflineCashShiftOperationAction({ ...operation.operation })
      if (!response.hasError && response.payload && operation.operation.kind === 'close' && response.payload.closedElsewhere) {
        // Review 2, finding 4 (option (b)): someone else closed the shift
        // first. Nothing was written; the close stays on the device in review
        // with its own error (count and withdrawal shown in the panel) until
        // the cashier removes it. In review it holds nothing back.
        await updatePendingCashShiftOperation(operation.id, {
          metadata: {
            ...operation.metadata,
            retryCount: operation.metadata.retryCount + 1,
            status: 'requires_review' satisfies SyncStatus,
            error: CASH_SHIFT_CLOSE_SUPERSEDED_ERROR,
            nextRetryAt: null,
            lastAttemptAt: new Date().toISOString(),
          },
        })
        announceCashShiftOperation({ operation: operation.operation, result: response.payload })
        return { kind: 'failed', decision: 'review' }
      }
      if (!response.hasError && response.payload) {
        await deletePendingCashShiftOperation(operation.id)
        announceCashShiftOperation({ operation: operation.operation, result: response.payload })
        return { kind: 'done', result: response.payload }
      }
      outcome = { kind: 'response', message: response.message }
    } catch {
      outcome = { kind: 'no-response' }
    }

    const retryCount = operation.metadata.retryCount + 1
    const decision = classifyCashShiftSyncError(outcome)
    await updatePendingCashShiftOperation(operation.id, {
      metadata: {
        ...operation.metadata,
        retryCount,
        status: decision === 'retry' ? ('failed' satisfies SyncStatus) : ('requires_review' satisfies SyncStatus),
        error: outcome.kind === 'response' ? (outcome.message ?? null) : null,
        nextRetryAt: decision === 'retry' ? computeNextRetryAt(retryCount) : null,
        lastAttemptAt: new Date().toISOString(),
      },
    })
    return { kind: 'failed', decision }
  }, [])

  const runSync = useCallback(async () => {
    const userId = await getQueueOwnerId()

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await refreshState(userId)
      return
    }

    const currentStore = storeIdRef.current
    const now = new Date()
    const all = await listPendingOrders().catch(() => [] as PendingOrder[])
    const operations = await listPendingCashShiftOperations().catch(() => [] as PendingCashShiftOperation[])
    const { toSync } = selectSyncCandidates(all, { now, userId, storeId: currentStore })
    const plan = planOfflineSync(toSync, selectCashShiftOperationCandidates(operations, { now, userId, storeId: currentStore }))

    // What an item may have to wait for: everything of this cashier and store
    // still on the device. Empty without shift operations (nothing ever waits).
    const myOperations = operations.filter((o) => isMyOperation(o, userId, currentStore))
    let outstanding: OfflineSyncItem[] = myOperations.length === 0
      ? []
      : [
          ...myOperations.map((item): OfflineSyncItem => ({ type: 'cash-shift-operation', item })),
          ...all.filter((o) => isMySale(o, userId, currentStore)).map((item): OfflineSyncItem => ({ type: 'sale', item })),
        ]
    let uploaded = 0

    for (let index = 0; index < plan.length; index += 1) {
      const entry = plan[index]
      if (outstanding.length > 0 && isWaitingOnCashShift(entry, outstanding)) continue

      const outcome = entry.type === 'sale' ? await syncSale(entry.item) : await syncCashShiftOperation(entry.item)

      if (outcome.kind === 'failed') {
        // In review it no longer holds anything back; a retry still does
        if (outcome.decision === 'review') {
          outstanding = outstanding.map((other) =>
            other.item.id === entry.item.id
              ? ({ ...other, item: { ...other.item, metadata: { ...other.item.metadata, status: 'requires_review' } } } as OfflineSyncItem)
              : other,
          )
        }
        continue
      }

      if (entry.type === 'sale') uploaded += 1
      outstanding = outstanding.filter((other) => other.item.id !== entry.item.id)

      // A recorded opening: its shift's queued items carry the server id from now on
      const operation = entry.type === 'cash-shift-operation' ? entry.item.operation : null
      const recordedShiftId = outcome.result?.applied ? outcome.result.shiftId : null
      if (operation?.kind === 'open' && recordedShiftId) {
        const rewrite = async (target: OfflineSyncItem): Promise<OfflineSyncItem> => {
          const rewritten = withRecordedCashShiftId(target, operation.clientReferenceId, recordedShiftId)
          if (!rewritten) return target
          if (rewritten.type === 'sale') {
            await updatePendingOrder(rewritten.item.id, { orderData: rewritten.item.orderData }).catch(() => undefined)
          } else {
            await updatePendingCashShiftOperation(rewritten.item.id, { operation: rewritten.item.operation }).catch(() => undefined)
          }
          return rewritten
        }
        outstanding = await Promise.all(outstanding.map(rewrite))
        for (let later = index + 1; later < plan.length; later += 1) {
          plan[later] = await rewrite(plan[later])
        }
      }
    }

    await refreshState(userId)
    // The uploaded sales now exist on the server: the "últimas ventas" lists reload (R-11)
    if (uploaded > 0) window.dispatchEvent(new Event(POS_SALE_COMPLETED_EVENT))
  }, [refreshState, syncSale, syncCashShiftOperation])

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

  const retryCashShiftOperationNow = useCallback(
    async (id: string) => {
      const operation = (await listPendingCashShiftOperations()).find((o) => o.id === id)
      if (!operation) return
      await updatePendingCashShiftOperation(id, {
        metadata: { ...operation.metadata, status: 'failed' satisfies SyncStatus, nextRetryAt: null, error: null },
      })
      await syncOnce()
    },
    [syncOnce],
  )

  const removeCashShiftOperation = useCallback(
    async (id: string) => {
      const operation = (await listPendingCashShiftOperations()).find((o) => o.id === id)
      if (!operation || operation.metadata.status !== 'requires_review') return
      await deletePendingCashShiftOperation(id)
      // Nothing was recorded on the server: for the POS it is as if it did not apply
      announceCashShiftOperation({ operation: operation.operation, result: { applied: false, shiftId: null, conflict: false } })
      await refreshState(await getQueueOwnerId())
    },
    [refreshState],
  )

  return {
    orders,
    waitingOtherOwner,
    retryNow,
    removeLocal,
    cashShiftOperations,
    retryCashShiftOperationNow,
    removeCashShiftOperation,
  }
}
