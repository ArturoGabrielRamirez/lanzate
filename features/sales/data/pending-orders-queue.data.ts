'use client'

import {
  OFFLINE_QUEUE_DB_NAME,
  OFFLINE_QUEUE_DB_VERSION,
  OFFLINE_QUEUE_STORE_NAME,
} from '@/features/sales/constants/offline-queue'
import type {
  PendingCashShiftOperation,
  PendingOrder,
  QueueStats,
  SyncStatus,
} from '@/features/sales/types/offline-queue.types'

/** A record of the store that is a cash shift operation (stage 19), not a sale. */
function isCashShiftOperationRecord(record: unknown): record is PendingCashShiftOperation {
  return typeof record === 'object' && record !== null && (record as { kind?: unknown }).kind === 'cash-shift-operation'
}

async function listAllRecords(): Promise<unknown[]> {
  return withStore('readonly', async (store) => {
    const request = store.getAll()
    return await new Promise<unknown[]>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result as unknown[])
      request.onerror = () => reject(request.error)
    })
  })
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(OFFLINE_QUEUE_DB_NAME, OFFLINE_QUEUE_DB_VERSION)

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(OFFLINE_QUEUE_STORE_NAME)) {
        db.createObjectStore(OFFLINE_QUEUE_STORE_NAME, { keyPath: 'id' })
      }
    }

    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => db.close()
      db.onclose = () => undefined
      resolve(db)
    }
    request.onerror = () => reject(request.error)
  })
}

async function withStore<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => Promise<T>
): Promise<T> {
  const db = await openDb()
  try {
    const tx = db.transaction(OFFLINE_QUEUE_STORE_NAME, mode)
    const store = tx.objectStore(OFFLINE_QUEUE_STORE_NAME)
    const result = await fn(store)
    return await new Promise<T>((resolve, reject) => {
      tx.oncomplete = () => resolve(result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export async function enqueuePendingOrder(order: PendingOrder): Promise<void> {
  await withStore('readwrite', async (store) => {
    store.put(order)
  })
}

/** The queued sales. Cash shift operations (stage 19) share the store and are left out. */
export async function listPendingOrders(): Promise<PendingOrder[]> {
  const records = await listAllRecords()
  return records.filter((record) => !isCashShiftOperationRecord(record)) as PendingOrder[]
}

export async function updatePendingOrder(
  id: string,
  updates: Partial<PendingOrder>
): Promise<void> {
  await withStore('readwrite', async (store) => {
    const getReq = store.get(id)
    const existing = await new Promise<PendingOrder | null>((resolve, reject) => {
      getReq.onsuccess = () => resolve((getReq.result as PendingOrder) ?? null)
      getReq.onerror = () => reject(getReq.error)
    })

    if (!existing) return
    store.put({ ...existing, ...updates })
  })
}

export async function deletePendingOrder(id: string): Promise<void> {
  await withStore('readwrite', async (store) => {
    store.delete(id)
  })
}

export async function getQueueStats(): Promise<QueueStats> {
  const orders = await listPendingOrders()
  const byStatus = (status: SyncStatus) =>
    orders.filter((o) => o.metadata.status === status).length

  const oldestPending = orders
    .filter((o) => o.metadata.status === 'pending' || o.metadata.status === 'failed')
    .map((o) => o.metadata.timestamp)
    .sort()[0] ?? null

  return {
    total: orders.length,
    pending: byStatus('pending'),
    syncing: byStatus('syncing'),
    failed: byStatus('failed'),
    requiresReview: byStatus('requires_review'),
    oldestPendingAt: oldestPending,
  }
}
