/**
 * Queue databases: `onversionchange` (stage 3b M9, carried into stage 5)
 *
 * `pending-orders-queue.data.ts` and `pending-cash-shift-operations.data.ts` open `lanzate_pos`. If the connection
 * did not close when another tab (or `clearOfflineData({ keepQueue: false })`) asks to delete the database, the
 * delete would stay `blocked`. Each module has to set `onversionchange` on the connection it opens and that handler
 * must close it. The real modules run over a minimal fake `indexedDB` that records the connection.
 */

import { afterEach, beforeEach, describe, expect, it } from 'bun:test'

import { OFFLINE_QUEUE_DB_NAME, OFFLINE_QUEUE_DB_VERSION, OFFLINE_QUEUE_STORE_NAME } from '@/features/sales/constants/offline-queue'
import { listPendingCashShiftOperations } from '@/features/sales/data/pending-cash-shift-operations.data'
import { listPendingOrders } from '@/features/sales/data/pending-orders-queue.data'

type Handler = (() => void) | null

interface FakeDb {
  closed: number
  onversionchange: Handler
  onclose: Handler
  objectStoreNames: { contains: () => boolean }
  createObjectStore: () => void
  close: () => void
  transaction: () => unknown
}

const connections: FakeDb[] = []
const openCalls: Array<{ name: string; version: number | undefined }> = []
const realIndexedDb = (globalThis as { indexedDB?: unknown }).indexedDB

function newConnection(): FakeDb {
  const db: FakeDb = {
    closed: 0,
    onversionchange: null,
    onclose: null,
    objectStoreNames: { contains: () => true },
    createObjectStore: () => {},
    close() {
      db.closed += 1
    },
    transaction() {
      const tx: { oncomplete: Handler; objectStore: () => unknown } = {
        oncomplete: null,
        objectStore: () => ({
          getAll: () => {
            const request: { result: unknown[]; onsuccess: Handler; onerror: Handler } = {
              result: [],
              onsuccess: null,
              onerror: null,
            }

            setTimeout(() => {
              request.onsuccess?.()
              // The module assigns oncomplete after the request resolved: complete in a later task.
              setTimeout(() => tx.oncomplete?.(), 0)
            }, 0)

            return request
          },
        }),
      }

      return tx
    },
  }

  return db
}

beforeEach(() => {
  connections.length = 0
  openCalls.length = 0
  ;(globalThis as { indexedDB?: unknown }).indexedDB = {
    open: (name: string, version?: number) => {
      openCalls.push({ name, version })

      const db = newConnection()
      const request: { result: FakeDb; onsuccess: Handler; onerror: Handler; onupgradeneeded: Handler; error: unknown } = {
        result: db,
        onsuccess: null,
        onerror: null,
        onupgradeneeded: null,
        error: null,
      }

      connections.push(db)
      setTimeout(() => request.onsuccess?.(), 0)

      return request
    },
  }
})

afterEach(() => {
  ;(globalThis as { indexedDB?: unknown }).indexedDB = realIndexedDb
})

describe.each([
  ['pending-orders-queue.data (listPendingOrders)', () => listPendingOrders()],
  ['pending-cash-shift-operations.data (listPendingCashShiftOperations)', () => listPendingCashShiftOperations()],
])('%s', (_name, read) => {
  it('opens lanzate_pos at its current version', async () => {
    await read()

    expect(openCalls).toEqual([{ name: OFFLINE_QUEUE_DB_NAME, version: OFFLINE_QUEUE_DB_VERSION }])
    expect(OFFLINE_QUEUE_STORE_NAME).toBeTruthy()
  })

  it('the onversionchange handler closes the connection (so a delete of the database is not blocked)', async () => {
    await read()

    const db = connections[0]
    // The module already closed it once after reading; the event must close it again if it were still open.
    const closedAfterRead = db.closed

    expect(typeof db.onversionchange).toBe('function')
    db.onversionchange?.()

    expect(db.closed).toBe(closedAfterRead + 1)
  })

  it('closes the connection when the read is done (no connection is left open)', async () => {
    await read()

    expect(connections).toHaveLength(1)
    expect(connections[0].closed).toBeGreaterThanOrEqual(1)
  })
})
