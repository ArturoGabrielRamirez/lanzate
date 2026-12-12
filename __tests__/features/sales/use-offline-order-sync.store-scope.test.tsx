/**
 * useOfflineOrderSync: storeScope and onItemSynced (offline stage 7)
 *
 * What the hook shows as "mine" (`isMySale`, `isMyOperation`, private to the hook, seen through `orders`,
 * `cashShiftOperations` and `waitingOtherOwner`) and what it uploads:
 * - `'selected'` (default, the POS): only the selected store; other stores and other users' sales wait (counted);
 * - `'any'` (outside the POS, D1): every store, but never another USER's items;
 * - sales with no owner (old format) count as the signed-in user's, in any store with `'any'`;
 * - `onItemSynced` tells the global provider about each item that went up, unless a sign-out started in between.
 *
 * The queue (IndexedDB), the owner and the actions are fakes.
 */

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import type { OfflineStoreScope } from '@/features/offline/constants/offline.constants'
import type { OfflineRecentSyncedItem } from '@/features/offline/types/offline-storage.types'
import { markOfflineClosing } from '@/features/offline/utils/offline-lifecycle'
import type { PendingCashShiftOperation, PendingOrder } from '@/features/sales/types/offline-queue.types'

const USER_ID = 'user-1'

let sales: PendingOrder[] = []
let operations: PendingCashShiftOperation[] = []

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
mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => USER_ID }))

let createImpl: (input: { clientReferenceId?: string }) => Promise<unknown> = async (input) => ({
  hasError: false,
  message: '',
  payload: { orderId: `order-${input.clientReferenceId}`, total: 900, saleNumber: 5 },
})
const createPosOrderAction = mock((input: { clientReferenceId?: string }) => createImpl(input))
mock.module('@/features/sales/actions', () => mockBarrelExports('features/sales/actions/index.ts', { createPosOrderAction }))
const syncOfflineCashShiftOperationAction = mock(async (_operation: unknown) => ({
  hasError: false,
  message: 'ok',
  payload: { applied: true, shiftId: 'shift-1', conflict: false },
}))
mock.module('@/features/cash-registers/actions/sync-offline-cash-shift-operation.action', () => ({ syncOfflineCashShiftOperationAction }))

const { useOfflineOrderSync } = await import('@/features/sales/hooks/use-offline-order-sync')

function sale(id: string, { storeId = 's1' as string | null, userId = USER_ID }: { storeId?: string | null; userId?: string } = {}): PendingOrder {
  return {
    id,
    orderData: { storeId: storeId ?? 'legacy-store', branchId: 'b1', items: [], payments: [], clientReferenceId: id },
    metadata: { timestamp: '2026-12-08T11:00:00.000Z', retryCount: 0, status: 'pending', error: null, lastAttemptAt: null, nextRetryAt: null },
    userId,
    ...(storeId ? { storeId } : {}),
  } as unknown as PendingOrder
}

function shiftOperation(id: string, { storeId = 's1', userId = USER_ID }: { storeId?: string; userId?: string } = {}): PendingCashShiftOperation {
  return {
    kind: 'cash-shift-operation',
    id,
    operation: { kind: 'open', clientReferenceId: id, occurredAt: '2026-12-08T11:00:00.000Z' },
    userId,
    storeId,
    metadata: { timestamp: '2026-12-08T11:00:00.000Z', retryCount: 0, status: 'pending', error: null, lastAttemptAt: null, nextRetryAt: null },
  } as unknown as PendingCashShiftOperation
}

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value })
}

Object.defineProperty(window.navigator, 'locks', {
  configurable: true,
  value: { request: async (_name: string, _options: unknown, run: (lock: unknown) => Promise<void>) => run({ name: _name }) },
})

const ids = (items: Array<{ id: string }>) => items.map((item) => item.id).sort()

beforeEach(() => {
  sales = []
  operations = []
  createPosOrderAction.mockClear()
  syncOfflineCashShiftOperationAction.mockClear()
  createImpl = async (input) => ({ hasError: false, message: '', payload: { orderId: `order-${input.clientReferenceId}`, total: 900, saleNumber: 5 } })
  setOnline(true)
})

afterEach(() => {
  cleanup()
  setOnline(true)
})

/** Offline, so the hook only reads the queue (what is "mine" and what waits), nothing is sent. */
function renderReadOnly(storeId: string | null, storeScope?: OfflineStoreScope) {
  setOnline(false)

  return renderHook((props: { storeId: string | null; storeScope?: OfflineStoreScope }) => useOfflineOrderSync(props.storeId, { storeScope: props.storeScope }), {
    initialProps: { storeId, storeScope },
  })
}

describe('useOfflineOrderSync: what is "mine" with storeScope', () => {
  beforeEach(() => {
    sales = [
      sale('s1-mine'),
      sale('s2-mine', { storeId: 's2' }),
      sale('s1-theirs', { userId: 'user-2' }),
      sale('legacy-no-store', { storeId: null }),
      sale('legacy-no-owner', { userId: 'unknown', storeId: 's2' }),
    ]
    operations = [shiftOperation('op-s1'), shiftOperation('op-s2', { storeId: 's2' }), shiftOperation('op-theirs', { userId: 'user-2' })]
  })

  it('default scope is "selected": the selected store (plus sales with no store), the rest waits', async () => {
    const { result } = renderReadOnly('s1')

    await waitFor(() => expect(result.current.orders.length).toBeGreaterThan(0))

    // s1-mine and the one with no store; the s2 sale with no owner (old format) belongs to s2, so it waits too
    expect(ids(result.current.orders)).toEqual(['legacy-no-store', 's1-mine'])
    expect(ids(result.current.cashShiftOperations ?? [])).toEqual(['op-s1'])
    expect(result.current.waitingOtherOwner).toBe(3)
  })

  it('"selected" explicit equals the default', async () => {
    const { result } = renderReadOnly('s1', 'selected')

    await waitFor(() => expect(result.current.orders.length).toBeGreaterThan(0))

    expect(ids(result.current.orders)).toEqual(['legacy-no-store', 's1-mine'])
    expect(result.current.waitingOtherOwner).toBe(3)
  })

  it('"any": every store of the user, the sale with no owner counts as mine, only the other user waits', async () => {
    const { result } = renderReadOnly(null, 'any')

    await waitFor(() => expect(result.current.orders.length).toBeGreaterThan(0))

    expect(ids(result.current.orders)).toEqual(['legacy-no-owner', 'legacy-no-store', 's1-mine', 's2-mine'])
    expect(ids(result.current.cashShiftOperations ?? [])).toEqual(['op-s1', 'op-s2'])
    // The sale and the shift operation of user-2 are not listed; only the sale is counted as waiting
    expect(result.current.waitingOtherOwner).toBe(1)
  })

  it('"any" with a selected store ignores it', async () => {
    const { result } = renderReadOnly('s1', 'any')

    await waitFor(() => expect(result.current.orders.length).toBe(4))
  })

  it('changing the scope on the fly (the POS opens) re-reads the queue', async () => {
    const { result, rerender } = renderReadOnly(null, 'any')

    await waitFor(() => expect(result.current.orders.length).toBe(4))

    rerender({ storeId: 's2', storeScope: 'selected' })

    await waitFor(() => expect(ids(result.current.orders)).toEqual(['legacy-no-owner', 'legacy-no-store', 's2-mine']))
    expect(ids(result.current.cashShiftOperations ?? [])).toEqual(['op-s2'])
  })
})

describe('useOfflineOrderSync: what is uploaded with storeScope', () => {
  it('"selected": only the selected store is sent', async () => {
    sales = [sale('s1-mine'), sale('s2-mine', { storeId: 's2' })]
    operations = [shiftOperation('op-s1'), shiftOperation('op-s2', { storeId: 's2' })]
    renderHook(() => useOfflineOrderSync('s1', { storeScope: 'selected' }))

    await waitFor(() => expect(ids(sales)).toEqual(['s2-mine']))
    await waitFor(() => expect(ids(operations)).toEqual(['op-s2']))

    expect(createPosOrderAction).toHaveBeenCalledTimes(1)
    expect(syncOfflineCashShiftOperationAction).toHaveBeenCalledTimes(1)
  })

  it('"any": every store of the user is sent, never another user\'s items', async () => {
    sales = [sale('s1-mine'), sale('s2-mine', { storeId: 's2' }), sale('theirs', { userId: 'user-2' })]
    operations = [shiftOperation('op-s2', { storeId: 's2' }), shiftOperation('op-theirs', { userId: 'user-2' })]
    renderHook(() => useOfflineOrderSync(null, { storeScope: 'any' }))

    await waitFor(() => expect(ids(sales)).toEqual(['theirs']))
    await waitFor(() => expect(ids(operations)).toEqual(['op-theirs']))

    expect(createPosOrderAction).toHaveBeenCalledTimes(2)
  })
})

describe('useOfflineOrderSync: onItemSynced', () => {
  it('is called once per sale that went up, with the sale\'s owner and the data of the answer', async () => {
    sales = [sale('q-1', { storeId: 's2' })]
    const onItemSynced = mock((_owner: string | null, _item: OfflineRecentSyncedItem) => {})
    renderHook(() => useOfflineOrderSync(null, { storeScope: 'any', onItemSynced }))

    await waitFor(() => expect(onItemSynced).toHaveBeenCalledTimes(1))

    const [owner, item] = onItemSynced.mock.calls[0]

    expect(owner).toBe(USER_ID)
    expect(item).toMatchObject({ id: 'q-1', kind: 'sale', storeId: 's2', total: 900, saleNumber: 5, orderId: 'order-q-1', operationKind: null })
    expect(Number.isNaN(Date.parse(item.syncedAt))).toBe(false)
  })

  it('a sale with no owner (old format) is reported with a null owner', async () => {
    sales = [sale('q-old', { userId: 'unknown' })]
    const onItemSynced = mock((_owner: string | null, _item: OfflineRecentSyncedItem) => {})
    renderHook(() => useOfflineOrderSync(null, { storeScope: 'any', onItemSynced }))

    await waitFor(() => expect(onItemSynced).toHaveBeenCalledTimes(1))

    expect(onItemSynced.mock.calls[0][0]).toBeNull()
  })

  it('a shift operation is reported as a cash-shift-operation with its kind and no order', async () => {
    operations = [shiftOperation('op-1')]
    const onItemSynced = mock((_owner: string | null, _item: OfflineRecentSyncedItem) => {})
    renderHook(() => useOfflineOrderSync(null, { storeScope: 'any', onItemSynced }))

    await waitFor(() => expect(onItemSynced).toHaveBeenCalledTimes(1))

    expect(onItemSynced.mock.calls[0][1]).toMatchObject({ id: 'op-1', kind: 'cash-shift-operation', operationKind: 'open', orderId: null, saleNumber: null })
  })

  it('a sale that failed is not reported', async () => {
    createImpl = async () => ({ hasError: true, message: 'errors.order.itemsMin', payload: null })
    sales = [sale('q-1')]
    const onItemSynced = mock((_owner: string | null, _item: OfflineRecentSyncedItem) => {})
    renderHook(() => useOfflineOrderSync(null, { storeScope: 'any', onItemSynced }))

    await waitFor(() => expect(sales[0]?.metadata.status).toBe('requires_review'))

    expect(onItemSynced).not.toHaveBeenCalled()
  })

  it('a sign-out that starts while the request is in flight: the sale is deleted (it went up) but nothing is reported', async () => {
    let finish: (value: unknown) => void = () => {}
    createImpl = () => new Promise((resolve) => { finish = resolve })
    sales = [sale('q-1')]
    const onItemSynced = mock((_owner: string | null, _item: OfflineRecentSyncedItem) => {})
    renderHook(() => useOfflineOrderSync(null, { storeScope: 'any', onItemSynced }))

    await waitFor(() => expect(createPosOrderAction).toHaveBeenCalledTimes(1))
    act(() => { markOfflineClosing() })
    await act(async () => { finish({ hasError: false, message: '', payload: { orderId: 'o1', total: 1, saleNumber: 1 } }) })

    await waitFor(() => expect(sales).toHaveLength(0))
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)) })

    expect(onItemSynced).not.toHaveBeenCalled()
  })
})
