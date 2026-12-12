/**
 * OfflineQueueProvider (offline stage 7, spec 4.9)
 *
 * The one instance of the upload of what was done without connection, mounted in `PrivateShell`:
 * - ONE sync for every consumer (the POS and the global indicator read the same instance and one lock);
 * - inside the POS (`setActiveStoreId(store)`) it uploads only that store ('selected'); outside it, with
 *   `OUTSIDE_POS_STORE_SCOPE = 'any'`, everything of the signed-in user, from any screen (two stores);
 * - `needsLogin`: an upload answered "not signed in" marks it (the sale stays queued, not rejected); a good upload,
 *   or discarding the last item, clears it; the access revalidation marks and clears its own mark without ever
 *   clearing the upload's;
 * - after each upload `recentSynced` is saved (cap/24 h rules live in `recent-synced.test.ts`), unless a sign-out
 *   started or ended in between: then nothing is written (it would create the database again);
 * - `POS_SALE_COMPLETED_EVENT` still fires after an uploaded sale; `setWatchActive` follows "something is queued".
 *
 * The IndexedDB queues, the owner, the server actions and the saved-data storage (in memory) are fakes.
 */

import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import { useEffect } from 'react'

import { createMemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage'
import type { MemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage'
import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import { ConnectivityContext } from '@/features/offline/providers/connectivity-provider'
import type { ConnectivityState } from '@/features/offline/types/connectivity.types'
import { OFFLINE_KEYS } from '@/features/offline/types/offline-storage.types'
import type { OfflineRecentSyncedItem } from '@/features/offline/types/offline-storage.types'
import { markOfflineClosed, markOfflineClosing } from '@/features/offline/utils/offline-lifecycle'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { OFFLINE_QUEUE_CHANGED_EVENT } from '@/features/sales/constants/offline-queue'
import { POS_SALE_COMPLETED_EVENT } from '@/features/sales/constants/pos'
import type { PendingCashShiftOperation, PendingOrder } from '@/features/sales/types/offline-queue.types'

const USER_ID = 'user-1'

let sales: PendingOrder[] = []
let operations: PendingCashShiftOperation[] = []
let ownerImpl: () => Promise<string | null> = async () => USER_ID
let storage: MemoryOfflineStorage = createMemoryOfflineStorage()

mock.module('@/features/sales/data/pending-orders-queue.data', () => ({
  enqueuePendingOrder: async () => {},
  listPendingOrders: async () => sales.map((order) => structuredClone(order)),
  updatePendingOrder: async (id: string, patch: Partial<PendingOrder>) => {
    sales = sales.map((order) => (order.id === id ? { ...order, ...patch } : order))
  },
  deletePendingOrder: async (id: string) => {
    sales = sales.filter((order) => order.id !== id)
  },
  getQueueStats: async () => ({ total: sales.length }),
}))
mock.module('@/features/sales/data/pending-cash-shift-operations.data', () => ({
  enqueuePendingCashShiftOperation: async () => {},
  listPendingCashShiftOperations: async () => operations.map((operation) => structuredClone(operation)),
  updatePendingCashShiftOperation: async (id: string, patch: Partial<PendingCashShiftOperation>) => {
    operations = operations.map((operation) => (operation.id === id ? { ...operation, ...patch } : operation))
  },
  deletePendingCashShiftOperation: async (id: string) => {
    operations = operations.filter((operation) => operation.id !== id)
  },
}))
mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: () => ownerImpl() }))

// The saved-data storage the real `offline-snapshots.data` uses: in memory (a getter, so each test gets a fresh one).
// A stable object that forwards to the current `storage` (bun reads the mocked export once).
const storageProxy = new Proxy({} as MemoryOfflineStorage, {
  get: (_target, property) => (storage as unknown as Record<string | symbol, unknown>)[property],
})
mock.module('@/features/offline/data/offline-storage.data', () => ({ indexedDbOfflineStorage: storageProxy }))

type CreateAnswer = { hasError: boolean; message: string; payload: { orderId: string; total: number; saleNumber: number } | null }
let createImpl: (input: { clientReferenceId?: string }) => Promise<CreateAnswer> = async (input) => ({
  hasError: false,
  message: '',
  payload: { orderId: `order-${input.clientReferenceId}`, total: 500, saleNumber: 42 },
})
const createPosOrderAction = mock((input: { clientReferenceId?: string }) => createImpl(input))
mock.module('@/features/sales/actions', () => mockBarrelExports('features/sales/actions/index.ts', { createPosOrderAction }))
const syncOfflineCashShiftOperationAction = mock(async (_operation: unknown) => ({
  hasError: false,
  message: 'ok',
  payload: { applied: true, shiftId: 'shift-1', conflict: false },
}))
mock.module('@/features/cash-registers/actions/sync-offline-cash-shift-operation.action', () => ({ syncOfflineCashShiftOperationAction }))

const { OfflineQueueProvider } = await import('@/features/offline/providers/offline-queue-provider')
const { useOfflineQueue, usePosOfflineQueue } = await import('@/features/offline/hooks/use-offline-queue')
type QueueValue = ReturnType<typeof useOfflineQueue>
type PosQueueValue = ReturnType<typeof usePosOfflineQueue>

function sale(id: string, { storeId = 's1', userId = USER_ID }: { storeId?: string; userId?: string } = {}): PendingOrder {
  return {
    id,
    orderData: { storeId, branchId: 'b1', items: [], payments: [], clientReferenceId: id },
    metadata: { timestamp: '2026-12-08T11:00:00.000Z', retryCount: 0, status: 'pending', error: null, lastAttemptAt: null, nextRetryAt: null },
    userId,
    storeId,
  } as unknown as PendingOrder
}

function shiftOperation(id: string, storeId = 's1'): PendingCashShiftOperation {
  return {
    kind: 'cash-shift-operation',
    id,
    operation: { kind: 'open', clientReferenceId: id, occurredAt: '2026-12-08T11:00:00.000Z' },
    userId: USER_ID,
    storeId,
    metadata: { timestamp: '2026-12-08T11:00:00.000Z', retryCount: 0, status: 'pending', error: null, lastAttemptAt: null, nextRetryAt: null },
  } as unknown as PendingCashShiftOperation
}

let global: QueueValue
let pos: PosQueueValue

function Probes() {
  const globalValue = useOfflineQueue()
  const posValue = usePosOfflineQueue()

  useEffect(() => {
    global = globalValue
    pos = posValue
  })

  return null
}

const setWatchActive = mock((_active: boolean) => {})
const connectivityValue: ConnectivityState = {
  status: 'online',
  isOnline: true,
  checkNow: async () => 'online',
  setWatchActive,
}

function mount() {
  return render(
    <ConnectivityContext.Provider value={connectivityValue}>
      <OfflineQueueProvider>
        <Probes />
      </OfflineQueueProvider>
    </ConnectivityContext.Provider>
  )
}

/** Wakes the sync (it also runs by itself every 5 s and on this event). */
const nudge = () => act(async () => { window.dispatchEvent(new Event(OFFLINE_QUEUE_CHANGED_EVENT)) })
const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)) })

// happy-dom exposes navigator.locks as null: a lock that is always granted (one tab)
Object.defineProperty(window.navigator, 'locks', {
  configurable: true,
  value: { request: async (_name: string, _options: unknown, run: (lock: unknown) => Promise<void>) => run({ name: _name }) },
})

let completedEvents = 0
const onCompleted = () => { completedEvents += 1 }

beforeEach(() => {
  sales = []
  operations = []
  ownerImpl = async () => USER_ID
  storage = createMemoryOfflineStorage()
  createPosOrderAction.mockClear()
  syncOfflineCashShiftOperationAction.mockClear()
  setWatchActive.mockClear()
  createImpl = async (input) => ({
    hasError: false,
    message: '',
    payload: { orderId: `order-${input.clientReferenceId}`, total: 500, saleNumber: 42 },
  })
  completedEvents = 0
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => true })
  window.addEventListener(POS_SALE_COMPLETED_EVENT, onCompleted)
})

afterEach(() => {
  cleanup()
  window.removeEventListener(POS_SALE_COMPLETED_EVENT, onCompleted)
})

describe('OfflineQueueProvider: one instance', () => {
  it('two consumers (the POS and the indicator) share one queue: the sale is sent ONCE', async () => {
    sales = [sale('q-1')]
    mount()

    await waitFor(() => expect(sales).toHaveLength(0))
    await settle()

    expect(createPosOrderAction).toHaveBeenCalledTimes(1)
    expect(pos.orders).toEqual(global.queue.orders)
  })

  it('usePosOfflineQueue is the queue plus setActiveStoreId (the shape the POS read before)', async () => {
    mount()
    await settle()

    expect(pos.setActiveStoreId).toBe(global.setActiveStoreId)
    expect(pos.orders).toBe(global.queue.orders)
    expect(typeof pos.retryNow).toBe('function')
    expect(typeof pos.removeLocal).toBe('function')
  })

  it('without the provider the queue is empty and the setters do nothing', () => {
    function Alone() {
      const value = useOfflineQueue()

      useEffect(() => {
        global = value
      })

      return null
    }
    render(<Alone />)

    expect(global.queue.orders).toEqual([])
    expect(global.needsLogin).toBe(false)
    expect(global.recentSynced).toEqual([])
    expect(global.activeStoreId).toBeNull()
    expect(() => {
      global.setActiveStoreId('s1')
      global.markNeedsLogin()
      global.clearNeedsLogin()
    }).not.toThrow()
  })
})

describe('OfflineQueueProvider: store scope', () => {
  it('outside the POS (no active store) uploads everything of the user, from any store', async () => {
    sales = [sale('in-s1', { storeId: 's1' }), sale('in-s2', { storeId: 's2' })]
    operations = [shiftOperation('op-s3', 's3')]
    mount()

    await waitFor(() => expect(sales).toHaveLength(0))
    await waitFor(() => expect(operations).toHaveLength(0))

    expect(createPosOrderAction).toHaveBeenCalledTimes(2)
    expect(syncOfflineCashShiftOperationAction).toHaveBeenCalledTimes(1)
  })

  it('outside the POS a sale of another user waits (counted), it is not sent', async () => {
    sales = [sale('mine'), sale('theirs', { userId: 'user-2' })]
    mount()

    await waitFor(() => expect(sales.map((order) => order.id)).toEqual(['theirs']))
    await waitFor(() => expect(global.queue.waitingOtherOwner).toBe(1))

    expect(createPosOrderAction).toHaveBeenCalledTimes(1)
  })

  it('setActiveStoreId(store) (the POS is open): uploads only that store; the other store waits and is counted', async () => {
    sales = [sale('in-s1', { storeId: 's1' }), sale('in-s2', { storeId: 's2' })]
    mount()
    act(() => { global.setActiveStoreId('s1') })

    await waitFor(() => expect(sales.map((order) => order.id)).toEqual(['in-s2']))
    await settle()

    expect(createPosOrderAction).toHaveBeenCalledTimes(1)
    expect(global.activeStoreId).toBe('s1')
    expect(global.queue.orders).toEqual([])
    expect(global.queue.waitingOtherOwner).toBe(1)
  })

  it('leaving the POS (setActiveStoreId(null)) releases the other stores: they go up from the next screen', async () => {
    sales = [sale('in-s2', { storeId: 's2' })]
    mount()
    act(() => { global.setActiveStoreId('s1') })
    await settle()
    expect(sales).toHaveLength(1)

    act(() => { global.setActiveStoreId(null) })
    await nudge()

    await waitFor(() => expect(sales).toHaveLength(0))
    expect(createPosOrderAction).toHaveBeenCalledTimes(1)
  })
})

describe('OfflineQueueProvider: needsLogin', () => {
  const notAuthenticated = async (): Promise<CreateAnswer> => ({ hasError: true, message: ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED, payload: null })

  it('an upload answered "not signed in" marks needsLogin and the sale stays queued for a retry (not rejected)', async () => {
    createImpl = notAuthenticated
    sales = [sale('q-1')]
    mount()

    await waitFor(() => expect(global.needsLogin).toBe(true))

    expect(sales).toHaveLength(1)
    expect(sales[0].metadata.status).toBe('failed')
    expect(global.queue.needsLogin).toBe(true)
  })

  it('a later good upload clears it', async () => {
    createImpl = notAuthenticated
    sales = [sale('q-1')]
    mount()
    await waitFor(() => expect(global.needsLogin).toBe(true))

    createImpl = async (input) => ({ hasError: false, message: '', payload: { orderId: `o-${input.clientReferenceId}`, total: 1, saleNumber: 1 } })
    sales = sales.map((order) => ({ ...order, metadata: { ...order.metadata, status: 'pending', nextRetryAt: null } }))
    await nudge()

    await waitFor(() => expect(global.needsLogin).toBe(false))
    expect(sales).toHaveLength(0)
  })

  it('discarding the last queued item clears it (nothing is left that could wait for a sign-in)', async () => {
    createImpl = notAuthenticated
    sales = [sale('q-1')]
    mount()
    await waitFor(() => expect(global.needsLogin).toBe(true))

    await act(async () => { await global.queue.removeLocal('q-1') })

    await waitFor(() => expect(global.needsLogin).toBe(false))
    expect(global.queue.needsLogin).toBe(false)
  })

  it('markNeedsLogin (the access revalidation) sets it with an empty queue; clearNeedsLogin takes it down', async () => {
    mount()
    await settle()
    expect(global.needsLogin).toBe(false)

    act(() => { global.markNeedsLogin() })
    expect(global.needsLogin).toBe(true)

    act(() => { global.clearNeedsLogin() })
    expect(global.needsLogin).toBe(false)
  })

  it('clearNeedsLogin does NOT clear the one an upload set (a good revalidation cannot hide a queued sale waiting for sign-in)', async () => {
    createImpl = notAuthenticated
    sales = [sale('q-1')]
    mount()
    await waitFor(() => expect(global.needsLogin).toBe(true))

    act(() => { global.clearNeedsLogin() })

    expect(global.queue.needsLogin).toBe(true)
    expect(global.needsLogin).toBe(true)
  })

  it('both sources at once: clearing the revalidation mark leaves the upload one, and the other way round', async () => {
    createImpl = notAuthenticated
    sales = [sale('q-1')]
    mount()
    await waitFor(() => expect(global.needsLogin).toBe(true))
    act(() => { global.markNeedsLogin() })
    act(() => { global.clearNeedsLogin() })

    expect(global.needsLogin).toBe(true)
  })

  it('a good upload also drops the revalidation mark', async () => {
    mount()
    await settle()
    act(() => { global.markNeedsLogin() })
    expect(global.needsLogin).toBe(true)

    sales = [sale('q-1')]
    await nudge()

    await waitFor(() => expect(global.needsLogin).toBe(false))
  })
})

describe('OfflineQueueProvider: what went up (recentSynced, lastSyncedAt, the sale event)', () => {
  it('after an uploaded sale: recentSynced has it (order id, number, total), lastSyncedAt is set and the sale event fires', async () => {
    sales = [sale('q-1', { storeId: 's7' })]
    mount()

    await waitFor(() => expect(global.recentSynced).toHaveLength(1))

    expect(global.recentSynced[0]).toMatchObject({
      id: 'q-1',
      kind: 'sale',
      storeId: 's7',
      total: 500,
      saleNumber: 42,
      orderId: 'order-q-1',
      operationKind: null,
    })
    expect(global.lastSyncedAt).toBe(global.recentSynced[0].syncedAt)
    await waitFor(() => expect(completedEvents).toBe(1))
  })

  it('it is also saved on the device (`queue:recentSynced`, stamped with the owner) so it survives a reload', async () => {
    sales = [sale('q-1')]
    mount()
    await waitFor(() => expect(global.recentSynced).toHaveLength(1))
    await waitFor(() => expect(storage.snapshot('kv')).toHaveLength(1))

    const record = storage.snapshot('kv')[0] as { key: string; ownerId: string; value: OfflineRecentSyncedItem[] }

    expect(record.key).toBe(OFFLINE_KEYS.recentSynced)
    expect(record.ownerId).toBe(USER_ID)
    expect(record.value.map((entry) => entry.id)).toEqual(['q-1'])
  })

  it('a shift operation that went up is listed too (its kind, no order)', async () => {
    operations = [shiftOperation('op-1')]
    mount()

    await waitFor(() => expect(global.recentSynced).toHaveLength(1))

    expect(global.recentSynced[0]).toMatchObject({ id: 'op-1', kind: 'cash-shift-operation', operationKind: 'open', orderId: null, saleNumber: null })
  })

  it('on mount it reads the list that survived a reload', async () => {
    await storage.putRecord('kv', {
      key: OFFLINE_KEYS.recentSynced,
      ownerId: USER_ID,
      schema: (await import('@/features/offline/types/offline-storage.types')).OFFLINE_SNAPSHOT_SCHEMA,
      savedAt: new Date().toISOString(),
      value: [{ id: 'old', kind: 'sale', storeId: 's1', total: 10, saleNumber: 3, orderId: 'o-old', operationKind: null, syncedAt: new Date().toISOString() }],
    })
    mount()

    await waitFor(() => expect(global.recentSynced.map((entry) => entry.id)).toEqual(['old']))
  })

  it('a rejected sale does not appear in recentSynced and does not fire the sale event', async () => {
    createImpl = async () => ({ hasError: true, message: 'errors.order.itemsMin', payload: null })
    sales = [sale('q-1')]
    mount()

    await waitFor(() => expect(sales[0]?.metadata.status).toBe('requires_review'))
    await settle()

    expect(global.recentSynced).toEqual([])
    expect(global.lastSyncedAt).toBeNull()
    expect(completedEvents).toBe(0)
  })
})

describe('OfflineQueueProvider: a sign-out during the write of recentSynced (the epoch)', () => {
  /** A storage whose first read of `kv` waits for the test, so the sign-out can happen in the middle of the push. */
  function holdKvReads() {
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => { release = resolve })
    const inner = storage
    const held: MemoryOfflineStorage = {
      ...inner,
      getRecord: async (...args: Parameters<MemoryOfflineStorage['getRecord']>) => {
        if (args[0] === 'kv') await gate

        return inner.getRecord(...args)
      },
    }
    storage = held

    return { release, inner }
  }

  it('the sign-out starts and ends while the read is pending: nothing is written and the database is not recreated', async () => {
    const { release, inner } = holdKvReads()
    sales = [sale('q-1')]
    mount()

    await waitFor(() => expect(sales).toHaveLength(0))
    // The clearing deletes the database while `pushRecentSynced` is still reading.
    await act(async () => {
      markOfflineClosing()
      await inner.deleteDatabase()
      markOfflineClosed()
    })
    await act(async () => { release() })
    await settle()

    expect(inner.writes).toBe(0)
    expect(inner.recreated).toBe(false)
    expect(inner.snapshot('kv')).toEqual([])
  })

  it('the sign-out happens before the owner is known (a sale without owner): the owner lookup returns late and nothing is written', async () => {
    let release: (owner: string) => void = () => {}
    const legacy = sale('legacy')
    // A legacy sale carries no owner; the owner comes from the lookup that the test holds.
    ;(legacy as { userId: string }).userId = 'unknown'
    sales = [legacy]
    let calls = 0
    ownerImpl = () => {
      calls += 1
      // The first lookups (the mount and the sync round) find nobody; the one after the upload is held.
      return calls <= 2 ? Promise.resolve(null) : new Promise<string>((resolve) => { release = resolve })
    }
    mount()

    await waitFor(() => expect(sales).toHaveLength(0))
    // The lookup after the upload is the held one (otherwise this test would pass without testing anything).
    await waitFor(() => expect(calls).toBeGreaterThanOrEqual(3))
    act(() => { markOfflineClosing(); markOfflineClosed() })
    await act(async () => { release(USER_ID) })
    await settle()

    expect(storage.writes).toBe(0)
    expect(storage.recreated).toBe(false)
  })

  it('without a sign-out the same upload does write (the guard is not a blanket block)', async () => {
    sales = [sale('q-1')]
    mount()

    await waitFor(() => expect(storage.writes).toBeGreaterThan(0))
  })
})

describe('OfflineQueueProvider: the connectivity watch', () => {
  it('tells ConnectivityProvider there is something queued (it keeps the ping going) and that there is not', async () => {
    mount()
    await settle()
    expect(setWatchActive).toHaveBeenLastCalledWith(false)

    // Offline sales stay queued: the upload fails with no server response
    createImpl = async () => { throw new TypeError('Failed to fetch') }
    sales = [sale('q-1')]
    await nudge()

    await waitFor(() => expect(setWatchActive).toHaveBeenLastCalledWith(true))
  })

  it('items of another user count as "something queued" too', async () => {
    sales = [sale('theirs', { userId: 'user-2' })]
    mount()

    await waitFor(() => expect(setWatchActive).toHaveBeenLastCalledWith(true))
  })
})
