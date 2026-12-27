/**
 * usePosTopProducts and the copy saved on the device (offline stage 4, spec 4.6)
 *
 * The person comes from the POS startup context (`ownerId`): without that context the hook neither reads nor saves.
 * - a good answer is saved for the store ("on the way"), unless the offline epoch changed while it was in flight;
 * - no response (the action rejects) and nothing shown for that store: the saved rows of that person, else an empty list;
 * - an answer WITH an error never uses the saved rows;
 * - rows already shown for the same store stay (no read of the device).
 */

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'


import { createMemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage'
import type { MemoryOfflineStorage } from '@/__tests__/helpers/create-memory-offline-storage'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import { POS_SALE_COMPLETED_EVENT, POS_TOP_PRODUCTS_MIN_RELOAD_MS } from '@/features/sales/constants/pos'
import type { PosStartupContextValue } from '@/features/sales/types/pos-startup.types'
import type { PosTopProduct } from '@/features/sales/types/pos.types'

import type { ReactNode } from 'react'

function row(id: string): PosTopProduct {
  return { productId: id, productName: id, imageUrl: null, totalSold: 1 } as PosTopProduct
}
function ok(payload: PosTopProduct[]): ServerResponse<PosTopProduct[]> {
  return { hasError: false, message: 'ok', payload }
}

let memory: MemoryOfflineStorage
let impl: (storeId: string) => Promise<ServerResponse<PosTopProduct[]>>
const getTopProductsAction = mock((storeId: string) => impl(storeId))
mock.module('@/features/sales/actions/get-top-products.action', () => ({ getTopProductsAction }))

const realStorageModule = await import('@/features/offline/data/offline-storage.data')
const storageProxy = new Proxy({}, { get: (_target, key) => (memory as unknown as Record<string | symbol, unknown>)[key] })
mock.module('@/features/offline/data/offline-storage.data', () => ({ ...realStorageModule, indexedDbOfflineStorage: storageProxy }))
// Imported by the startup context (the hook reads `PosStartupContext` from it)
mock.module('@/features/sales/actions/get-pos-startup.action', () => ({ getPosStartupAction: async () => { throw new Error('unused') } }))
mock.module('@/features/sales/actions/get-pos-store-data.action', () => ({ getPosStoreDataAction: async () => { throw new Error('unused') } }))
mock.module('@/features/cash-registers/actions/get-my-cash-shift.action', () => ({ getMyCashShiftAction: async () => ({ hasError: true, message: 'x', payload: null }) }))

const lifecycle = await import('@/features/offline/utils/offline-lifecycle')
const writes = await import('@/features/offline/services/write-pos-snapshots')
const { PosStartupContext } = await import('@/features/sales/context/pos-startup-context')
const { usePosTopProducts } = await import('@/features/sales/hooks/use-pos-top-products')

function withOwner(ownerId: string | null) {
  const value = { ownerId } as unknown as PosStartupContextValue
  function OwnerWrapper({ children }: { children: ReactNode }) {
    return <PosStartupContext.Provider value={value}>{children}</PosStartupContext.Provider>
  }
  return OwnerWrapper
}

async function seedTop(ownerId: string, storeId: string, rows: PosTopProduct[]) {
  await writes.savePosTopSnapshot({ ownerId, epoch: lifecycle.captureOfflineEpoch(), storage: memory }, storeId, rows)
}

function topKeys() {
  return memory.snapshot('kv').map((record) => (record as { key: string }).key)
}

const realNow = Date.now.bind(Date)
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

beforeEach(() => {
  memory = createMemoryOfflineStorage()
  impl = async () => ok([row('p-1')])
  getTopProductsAction.mockClear()
})

afterEach(cleanup)

describe('usePosTopProducts: the on-the-way write', () => {
  it('a good answer is saved for that store and that person', async () => {
    const { result } = renderHook(() => usePosTopProducts('store-1'), { wrapper: withOwner('user-1') })

    await waitFor(() => expect(result.current.topProducts.map((p) => p.productId)).toEqual(['p-1']))
    await waitFor(() => expect(topKeys()).toEqual(['pos:top:store-1']))

    const saved = await memory.getRecord<{ ownerId: string; value: PosTopProduct[] }>('kv', 'pos:top:store-1')
    expect(saved?.ownerId).toBe('user-1')
    expect(saved?.value.map((p) => p.productId)).toEqual(['p-1'])
  })

  it('without the startup context (no person) it neither saves nor reads', async () => {
    const { result } = renderHook(() => usePosTopProducts('store-1'))

    await waitFor(() => expect(result.current.topProducts.map((p) => p.productId)).toEqual(['p-1']))
    await sleep(20)

    expect(memory.writes).toBe(0)
  })

  it('the context has no owner yet (null): nothing is saved', async () => {
    const { result } = renderHook(() => usePosTopProducts('store-1'), { wrapper: withOwner(null) })

    await waitFor(() => expect(result.current.topProducts).toHaveLength(1))
    await sleep(20)

    expect(memory.writes).toBe(0)
  })

  it('an epoch that changed while the answer was in flight (a sign-out) saves nothing', async () => {
    impl = async () => {
      lifecycle.markOfflineClosing()
      lifecycle.markOfflineClosed()
      return ok([row('p-1')])
    }
    const { result } = renderHook(() => usePosTopProducts('store-1'), { wrapper: withOwner('user-1') })

    await waitFor(() => expect(result.current.topProducts).toHaveLength(1))
    await sleep(20)

    expect(memory.writes).toBe(0)
  })

  it('an answer WITH an error is not saved', async () => {
    impl = async () => ({ hasError: true, message: 'x', payload: null })
    const { result } = renderHook(() => usePosTopProducts('store-1'), { wrapper: withOwner('user-1') })

    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(1))
    await sleep(20)

    expect(result.current.topProducts).toEqual([])
    expect(memory.writes).toBe(0)
  })
})

describe('usePosTopProducts: no response', () => {
  it('with nothing shown: the rows saved for that store and that person', async () => {
    await seedTop('user-1', 'store-1', [row('saved-1'), row('saved-2')])
    impl = async () => { throw new Error('Failed to fetch') }
    const { result } = renderHook(() => usePosTopProducts('store-1'), { wrapper: withOwner('user-1') })

    await waitFor(() => expect(result.current.topProducts.map((p) => p.productId)).toEqual(['saved-1', 'saved-2']))
  })

  it('rows saved by ANOTHER person are not shown', async () => {
    await seedTop('user-2', 'store-1', [row('saved-1')])
    impl = async () => { throw new Error('Failed to fetch') }
    const { result } = renderHook(() => usePosTopProducts('store-1'), { wrapper: withOwner('user-1') })

    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(1))
    await sleep(30)

    expect(result.current.topProducts).toEqual([])
  })

  it('rows saved for ANOTHER store are not shown', async () => {
    await seedTop('user-1', 'store-2', [row('saved-1')])
    impl = async () => { throw new Error('Failed to fetch') }
    const { result } = renderHook(() => usePosTopProducts('store-1'), { wrapper: withOwner('user-1') })

    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(1))
    await sleep(30)

    expect(result.current.topProducts).toEqual([])
  })

  it('nothing saved: an empty list, not an error', async () => {
    impl = async () => { throw new Error('Failed to fetch') }
    const { result } = renderHook(() => usePosTopProducts('store-1'), { wrapper: withOwner('user-1') })

    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(1))
    await sleep(30)

    expect(result.current.topProducts).toEqual([])
  })

  it('without the startup context there is no person: the saved rows are not read', async () => {
    await seedTop('user-1', 'store-1', [row('saved-1')])
    impl = async () => { throw new Error('Failed to fetch') }
    const { result } = renderHook(() => usePosTopProducts('store-1'))

    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(1))
    await sleep(30)

    expect(result.current.topProducts).toEqual([])
  })

  it('an answer WITH an error never uses the saved rows', async () => {
    await seedTop('user-1', 'store-1', [row('saved-1')])
    impl = async () => ({ hasError: true, message: 'x', payload: null })
    const { result } = renderHook(() => usePosTopProducts('store-1'), { wrapper: withOwner('user-1') })

    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(1))
    await sleep(30)

    expect(result.current.topProducts).toEqual([])
  })

  it('rows already shown for the same store stay, and the saved ones do not replace them', async () => {
    await seedTop('user-1', 'store-1', [row('saved-1')])
    const { result } = renderHook(() => usePosTopProducts('store-1'), { wrapper: withOwner('user-1') })
    await waitFor(() => expect(result.current.topProducts.map((p) => p.productId)).toEqual(['p-1']))

    impl = async () => { throw new Error('Failed to fetch') }
    // Past the minimum between reloads, so the sale event really asks again (and the request rejects)
    const nowSpy = spyOn(Date, 'now').mockImplementation(() => realNow() + POS_TOP_PRODUCTS_MIN_RELOAD_MS + 1000)
    try {
      act(() => { window.dispatchEvent(new Event(POS_SALE_COMPLETED_EVENT)) })
      await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(2))
      await sleep(30)
    } finally {
      nowSpy.mockRestore()
    }

    expect(result.current.topProducts.map((p) => p.productId)).toEqual(['p-1'])
  })
})
