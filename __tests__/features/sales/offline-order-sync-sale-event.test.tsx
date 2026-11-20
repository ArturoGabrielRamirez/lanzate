/**
 * useOfflineOrderSync → POS_SALE_COMPLETED_EVENT (cash registers stage 12, R-11)
 *
 * The offline queue fires the "últimas ventas" reload only when a sync round
 * uploaded at least one sale:
 * - one or more uploaded: the event, once per round;
 * - nothing queued, every send rejected by the server, or no server answer:
 *   no event;
 * - the browser offline: nothing is sent and no event.
 *
 * The queue (IndexedDB), the queue owner and the action are mocked.
 */

import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import { POS_SALE_COMPLETED_EVENT } from '@/features/sales/constants/pos'
import type { PendingOrder } from '@/features/sales/types/offline-queue.types'

const USER_ID = 'user-1'
const STORE_ID = 'store-1'

let queue: PendingOrder[] = []
mock.module('@/features/sales/data/pending-orders-queue.data', () => ({
  enqueuePendingOrder: async () => {},
  listPendingOrders: async () => queue.map((order) => ({ ...order, metadata: { ...order.metadata } })),
  updatePendingOrder: async (id: string, patch: Partial<PendingOrder>) => {
    queue = queue.map((order) => (order.id === id ? { ...order, ...patch } : order))
  },
  deletePendingOrder: async (id: string) => {
    queue = queue.filter((order) => order.id !== id)
  },
  getQueueStats: async () => ({ total: queue.length }),
}))

mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => USER_ID }))

type CreateImpl = (input: { clientReferenceId?: string }) => Promise<ServerResponse<{ orderId: string }>>
let createImpl: CreateImpl = async () => ({ hasError: false, message: '', payload: { orderId: 'order-1' } })
const createPosOrderAction = mock((input: { clientReferenceId?: string }) => createImpl(input))
mock.module('@/features/sales/actions', () =>
  mockBarrelExports('features/sales/actions/index.ts', { createPosOrderAction }),
)

function pending(id: string): PendingOrder {
  return {
    id,
    orderData: { storeId: STORE_ID, branchId: 'branch-1', items: [], payments: [], clientReferenceId: id },
    metadata: { timestamp: new Date().toISOString(), retryCount: 0, status: 'pending', error: null },
    userId: USER_ID,
    storeId: STORE_ID,
  } as unknown as PendingOrder
}

let events = 0
const onEvent = () => { events += 1 }

// happy-dom exposes navigator.locks as null: a lock that is always granted (one tab)
Object.defineProperty(window.navigator, 'locks', {
  configurable: true,
  value: { request: async (_name: string, _options: unknown, run: (lock: unknown) => Promise<void>) => run({ name: _name }) },
})

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value })
}

async function renderSync() {
  const { useOfflineOrderSync } = await import('@/features/sales/hooks/use-offline-order-sync')
  return renderHook(() => useOfflineOrderSync(STORE_ID))
}

beforeEach(() => {
  queue = []
  events = 0
  createPosOrderAction.mockClear()
  createImpl = async () => ({ hasError: false, message: '', payload: { orderId: 'order-1' } })
  setOnline(true)
  window.addEventListener(POS_SALE_COMPLETED_EVENT, onEvent)
})

afterEach(() => {
  cleanup()
  window.removeEventListener(POS_SALE_COMPLETED_EVENT, onEvent)
  setOnline(true)
})

describe('useOfflineOrderSync and the "últimas ventas" reload', () => {
  it('a round that uploads sales fires the event once', async () => {
    queue = [pending('q-1'), pending('q-2')]
    await renderSync()

    await waitFor(() => expect(queue).toHaveLength(0))
    await waitFor(() => expect(events).toBe(1))
    expect(createPosOrderAction).toHaveBeenCalledTimes(2)
  })

  it('one uploaded and one rejected still fires the event (at least one sale exists now)', async () => {
    queue = [pending('q-ok'), pending('q-bad')]
    createImpl = async (input) =>
      input.clientReferenceId === 'q-bad'
        ? { hasError: true, message: 'errors.order.invalidData', payload: null }
        : { hasError: false, message: '', payload: { orderId: 'order-ok' } }
    await renderSync()

    await waitFor(() => expect(createPosOrderAction).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(events).toBe(1))
    expect(queue.map((order) => order.id)).toEqual(['q-bad'])
  })

  it('an empty queue does not fire the event', async () => {
    await renderSync()

    await new Promise((r) => setTimeout(r, 50))
    expect(createPosOrderAction).not.toHaveBeenCalled()
    expect(events).toBe(0)
  })

  it('every send rejected by the server: no event', async () => {
    queue = [pending('q-1')]
    createImpl = async () => ({ hasError: true, message: 'errors.order.invalidData', payload: null })
    await renderSync()

    await waitFor(() => expect(createPosOrderAction).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(queue[0]?.metadata.status).toBe('requires_review'))
    expect(events).toBe(0)
  })

  it('no server answer (the action throws): no event, the sale goes back to "failed"', async () => {
    queue = [pending('q-1')]
    createImpl = async () => { throw new TypeError('Failed to fetch') }
    await renderSync()

    await waitFor(() => expect(createPosOrderAction).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(queue[0]?.metadata.status).toBe('failed'))
    expect(events).toBe(0)
  })

  it('offline: nothing is sent and no event', async () => {
    setOnline(false)
    queue = [pending('q-1')]
    await renderSync()

    await new Promise((r) => setTimeout(r, 50))
    expect(createPosOrderAction).not.toHaveBeenCalled()
    expect(events).toBe(0)
  })
})
