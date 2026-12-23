'use client'

import {
  OFFLINE_QUEUE_DB_NAME,
  OFFLINE_QUEUE_DB_VERSION,
  OFFLINE_QUEUE_STORE_NAME,
} from '@/features/sales/constants/offline-queue'
import type { PendingCashShiftOperation } from '@/features/sales/types/offline-queue.types'

/**
 * Pending Cash Shift Operations Data
 *
 * Cash registers stage 19 (spec §4.16): the shift operations the POS made
 * without connection (open, close, movement). They live in the SAME
 * IndexedDB database and object store as the queued sales
 * (`pending-orders-queue.data.ts`), told apart by `kind:
 * 'cash-shift-operation'` — so neither the database version nor the store
 * changes, and `listPendingOrders` leaves them out. The open/transaction
 * helpers are repeated here on purpose: the sales queue module keeps exactly
 * its exports.
 */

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

/** A record of the store that is a cash shift operation, not a sale (a sale has no `kind`). */
function isCashShiftOperationRecord(record: unknown): record is PendingCashShiftOperation {
  return typeof record === 'object' && record !== null && (record as { kind?: unknown }).kind === 'cash-shift-operation'
}

export async function enqueuePendingCashShiftOperation(operation: PendingCashShiftOperation): Promise<void> {
  await withStore('readwrite', async (store) => {
    store.put(operation)
  })
}

export async function listPendingCashShiftOperations(): Promise<PendingCashShiftOperation[]> {
  const records = await withStore('readonly', async (store) => {
    const request = store.getAll()
    return await new Promise<unknown[]>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result as unknown[])
      request.onerror = () => reject(request.error)
    })
  })
  return records.filter(isCashShiftOperationRecord)
}

export async function updatePendingCashShiftOperation(
  id: string,
  updates: Partial<Omit<PendingCashShiftOperation, 'kind' | 'id'>>
): Promise<void> {
  await withStore('readwrite', async (store) => {
    const getReq = store.get(id)
    const existing = await new Promise<unknown>((resolve, reject) => {
      getReq.onsuccess = () => resolve(getReq.result ?? null)
      getReq.onerror = () => reject(getReq.error)
    })

    if (!isCashShiftOperationRecord(existing)) return
    store.put({ ...existing, ...updates })
  })
}

export async function deletePendingCashShiftOperation(id: string): Promise<void> {
  await withStore('readwrite', async (store) => {
    store.delete(id)
  })
}
