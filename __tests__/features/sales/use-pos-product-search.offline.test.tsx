/**
 * usePosProductSearch with no connection (offline stage 4, spec 4.6)
 *
 * - the action answers: the saved catalog is never read;
 * - the action THROWS (no response): the search runs over the saved catalog of the store for the person of the session,
 *   at the chosen branch, and the rows are marked as saved stock (`isStockFromSaved`) so they are never refused;
 * - the action answers WITH an error: an empty list, the saved catalog is never read;
 * - nothing saved, no session or an unreadable catalog: an empty list and `isPending` goes back to false;
 * - an older request's saved result is dropped when a newer one started.
 */

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { makeCatalogProduct } from '@/__tests__/helpers/offline-catalog-fixtures'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import type { OfflineCatalogProduct } from '@/features/offline/types/offline-storage.types'
import type { PosSearchProduct } from '@/features/sales/types/pos-search.types'

type Input = { storeId: string; branchId?: string | null; query: string }
let impl: (input: Input) => Promise<ServerResponse<PosSearchProduct[]>>
const searchPosProductsAction = mock((input: Input) => impl(input))
mock.module('@/features/sales/actions/search-pos-products.action', () => ({ searchPosProductsAction }))

let catalog: OfflineCatalogProduct[] | null
let catalogThrows = false
let catalogGate: Promise<void> | null = null
const getOfflineCatalog = mock(async (_storeId: string, _ownerId: string) => {
  if (catalogGate) await catalogGate
  if (catalogThrows) throw new Error('idb')
  return catalog
})
mock.module('@/features/offline/data/catalog-memory', () => ({ getOfflineCatalog, invalidateOfflineCatalog: () => {} }))

let ownerId: string | null = 'user-1'
mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => ownerId }))

function serverProduct(): PosSearchProduct {
  return {
    id: 'p-server',
    name: 'Del servidor',
    imageUrl: null,
    isDigital: false,
    trackInventory: true,
    variants: [{ id: 'v-server', sku: 'S', price: 10, trackInventory: true, label: null, rawBranchStock: 4, campaign: null, stock: { tracked: true, available: 4, expired: 0 } }],
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function load() {
  const { usePosProductSearch } = await import('@/features/sales/hooks/use-pos-product-search')
  return usePosProductSearch
}

beforeEach(() => {
  impl = async () => { throw new Error('Failed to fetch') }
  searchPosProductsAction.mockClear()
  getOfflineCatalog.mockClear()
  catalog = [
    makeCatalogProduct('p1', { name: 'Camiseta Básica', variants: [{ id: 'v1', sku: 'CAM-1', stockByBranch: { 'branch-a': 3, 'branch-b': 9 } }] }),
    makeCatalogProduct('p2', { name: 'Pantalón', variants: [{ id: 'v2', sku: 'PAN-1', stockByBranch: { 'branch-a': 0 } }] }),
  ]
  catalogThrows = false
  catalogGate = null
  ownerId = 'user-1'
})

afterEach(cleanup)

describe('usePosProductSearch: with the server answering', () => {
  it('never reads the saved catalog', async () => {
    impl = async () => ({ hasError: false, message: 'ok', payload: [serverProduct()] })
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-a'))

    act(() => result.current.setQuery('camiseta'))
    await waitFor(() => expect(result.current.results.map((v) => v.variantId)).toEqual(['v-server']))

    expect(getOfflineCatalog).not.toHaveBeenCalled()
    expect(result.current.results[0].isStockFromSaved).toBeUndefined()
  })

  it('an answer WITH an error is an empty list: the saved catalog is NOT used, even if it has matches', async () => {
    impl = async () => ({ hasError: true, message: 'errors.store.noPermission', payload: null })
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-a'))

    act(() => result.current.setQuery('camiseta'))
    await waitFor(() => expect(searchPosProductsAction).toHaveBeenCalledTimes(1))
    await sleep(30)

    expect(result.current.results).toEqual([])
    expect(getOfflineCatalog).not.toHaveBeenCalled()
    expect(result.current.isPending).toBe(false)
  })
})

describe('usePosProductSearch: the action throws (no response)', () => {
  it('searches the saved catalog of that store for that person, with no accents and no case', async () => {
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-a'))

    act(() => result.current.setQuery('BASICA'))
    await waitFor(() => expect(result.current.results.map((v) => v.variantId)).toEqual(['v1']))

    expect(getOfflineCatalog).toHaveBeenCalledWith('store-1', 'user-1')
    expect(result.current.isPending).toBe(false)
  })

  it('the rows carry the saved stock of the chosen branch and are marked as saved (never refused)', async () => {
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-a'))

    act(() => result.current.setQuery('pantalon'))
    await waitFor(() => expect(result.current.results).toHaveLength(1))

    expect(result.current.results[0]).toMatchObject({ variantId: 'v2', totalStock: 0, isStockFromSaved: true, cost: 0 })
  })

  it('without a branch the stock of every branch is added up', async () => {
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', null))

    act(() => result.current.setQuery('camiseta'))
    await waitFor(() => expect(result.current.results).toHaveLength(1))

    expect(result.current.results[0].totalStock).toBe(12)
  })

  it('nothing saved (null catalog): an empty list, not pending', async () => {
    catalog = null
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-a'))

    act(() => result.current.setQuery('camiseta'))
    await waitFor(() => expect(getOfflineCatalog).toHaveBeenCalled())
    await sleep(30)

    expect(result.current.results).toEqual([])
    expect(result.current.isPending).toBe(false)
  })

  it('no session (no owner): the saved catalog is not read, an empty list', async () => {
    ownerId = null
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-a'))

    act(() => result.current.setQuery('camiseta'))
    await waitFor(() => expect(searchPosProductsAction).toHaveBeenCalledTimes(1))
    await sleep(30)

    expect(getOfflineCatalog).not.toHaveBeenCalled()
    expect(result.current.results).toEqual([])
  })

  it('an unreadable catalog does not break the search', async () => {
    catalogThrows = true
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-a'))

    act(() => result.current.setQuery('camiseta'))
    await waitFor(() => expect(getOfflineCatalog).toHaveBeenCalled())
    await sleep(30)

    expect(result.current.results).toEqual([])
    expect(result.current.isPending).toBe(false)
  })

  it('a query with no match: an empty list', async () => {
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-a'))

    act(() => result.current.setQuery('zapatilla'))
    await waitFor(() => expect(getOfflineCatalog).toHaveBeenCalled())
    await sleep(30)

    expect(result.current.results).toEqual([])
  })

  it('a saved result that arrives after the text was cleared is dropped', async () => {
    let release!: () => void
    catalogGate = new Promise<void>((resolve) => { release = resolve })
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-a'))

    act(() => result.current.setQuery('camiseta'))
    await waitFor(() => expect(getOfflineCatalog).toHaveBeenCalled())
    act(() => result.current.setQuery(''))
    release()
    await sleep(30)

    expect(result.current.results).toEqual([])
  })
})
