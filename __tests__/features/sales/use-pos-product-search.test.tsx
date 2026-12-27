/**
 * usePosProductSearch Tests (POS fast load, stage 6)
 *
 * - One call to the action, 300 ms after the last keystroke (typing fast does
 *   not call for each letter); it carries the store, the branch and the text.
 * - Nothing is called without text, with only spaces or without a store.
 * - An answer that arrives after a newer request is dropped; clearing the text
 *   also drops the answer in flight.
 * - No network (the action rejects) or an error answer: empty list, nothing
 *   reaches an error boundary, `isPending` goes back to false.
 * - Results are the mapped rows (campaign price, stock).
 * Real timers: the 300 ms are waited for.
 */

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import { Component, type ReactNode } from 'react'

import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import type { PosSearchProduct } from '@/features/sales/types/pos-search.types'

type Input = { storeId: string; branchId?: string | null; query: string }
type Impl = (input: Input) => Promise<ServerResponse<PosSearchProduct[]>>

let impl: Impl = async () => ok([searchProduct('p1')])
const searchPosProductsAction = mock((input: Input) => impl(input))
mock.module('@/features/sales/actions/search-pos-products.action', () => ({ searchPosProductsAction }))

function ok<T>(payload: T): ServerResponse<T> {
  return { hasError: false, message: 'success.order.fetched', payload }
}
function fail<T>(): ServerResponse<T> {
  return { hasError: true, message: 'errors.store.noPermission', payload: null }
}

function searchProduct(id: string, overrides: Partial<PosSearchProduct['variants'][number]> = {}): PosSearchProduct {
  return {
    id,
    name: `Producto ${id}`,
    imageUrl: null,
    isDigital: false,
    trackInventory: true,
    variants: [
      {
        id: `${id}-v1`,
        sku: `SKU-${id}`,
        price: 1000,
        trackInventory: true,
        label: null,
        rawBranchStock: 4,
        campaign: { effectivePrice: 800, eventName: 'Oferta' },
        stock: { tracked: true, available: 3, expired: 1 },
        ...overrides,
      },
    ],
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => { resolve = r })
  return { promise, resolve }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

const boundaryErrors: unknown[] = []
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) { boundaryErrors.push(error) }
  render() { return this.state.failed ? null : this.props.children }
}
const wrapper = ({ children }: { children: ReactNode }) => <Boundary>{children}</Boundary>

async function load() {
  const { usePosProductSearch } = await import('@/features/sales/hooks/use-pos-product-search')
  return usePosProductSearch
}

beforeEach(() => {
  searchPosProductsAction.mockClear()
  impl = async () => ok([searchProduct('p1')])
  boundaryErrors.length = 0
})

afterEach(cleanup)

describe('usePosProductSearch', () => {
  it('starts with an empty text, an empty list and no call', async () => {
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-1'), { wrapper })

    await act(async () => { await sleep(400) })
    expect(result.current.query).toBe('')
    expect(result.current.results).toEqual([])
    expect(result.current.isPending).toBe(false)
    expect(searchPosProductsAction).not.toHaveBeenCalled()
  })

  it('calls the action once, only after 300 ms, with the store, the branch and the text', async () => {
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-1'), { wrapper })

    act(() => result.current.setQuery('remera'))
    await act(async () => { await sleep(150) })
    expect(searchPosProductsAction).not.toHaveBeenCalled()

    await waitFor(() => expect(searchPosProductsAction).toHaveBeenCalledTimes(1))
    expect(searchPosProductsAction).toHaveBeenCalledWith({ storeId: 'store-1', branchId: 'branch-1', query: 'remera' })
  })

  it('typing fast makes one call with the last text', async () => {
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-1'), { wrapper })

    act(() => result.current.setQuery('r'))
    await act(async () => { await sleep(80) })
    act(() => result.current.setQuery('re'))
    await act(async () => { await sleep(80) })
    act(() => result.current.setQuery('rem'))

    await waitFor(() => expect(result.current.results).toHaveLength(1))
    await act(async () => { await sleep(400) })
    expect(searchPosProductsAction).toHaveBeenCalledTimes(1)
    expect(searchPosProductsAction).toHaveBeenCalledWith({ storeId: 'store-1', branchId: 'branch-1', query: 'rem' })
  })

  it('the text is trimmed before the call', async () => {
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', null), { wrapper })

    act(() => result.current.setQuery('  remera  '))

    await waitFor(() => expect(searchPosProductsAction).toHaveBeenCalledTimes(1))
    expect(searchPosProductsAction).toHaveBeenCalledWith({ storeId: 'store-1', branchId: null, query: 'remera' })
  })

  it('only spaces never call the action', async () => {
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-1'), { wrapper })

    act(() => result.current.setQuery('    '))
    await act(async () => { await sleep(400) })

    expect(searchPosProductsAction).not.toHaveBeenCalled()
    expect(result.current.results).toEqual([])
  })

  it('without a store never calls the action', async () => {
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch(null, null), { wrapper })

    act(() => result.current.setQuery('remera'))
    await act(async () => { await sleep(400) })

    expect(searchPosProductsAction).not.toHaveBeenCalled()
    expect(result.current.results).toEqual([])
  })

  it('returns the mapped rows (campaign price, stock) and isPending goes back to false', async () => {
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-1'), { wrapper })

    act(() => result.current.setQuery('remera'))
    await waitFor(() => expect(result.current.results).toHaveLength(1))
    await waitFor(() => expect(result.current.isPending).toBe(false))

    expect(result.current.results[0]).toMatchObject({
      variantId: 'p1-v1',
      productId: 'p1',
      price: 1000,
      eventPrice: 800,
      activeEventName: 'Oferta',
      totalStock: 4,
      expiredStock: 1,
    })
  })

  it('drops an answer that arrives after a newer request', async () => {
    const first = deferred<ServerResponse<PosSearchProduct[]>>()
    const second = deferred<ServerResponse<PosSearchProduct[]>>()
    const queue = [first.promise, second.promise]
    impl = () => queue.shift() ?? Promise.resolve(ok([]))

    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-1'), { wrapper })

    act(() => result.current.setQuery('uno'))
    await waitFor(() => expect(searchPosProductsAction).toHaveBeenCalledTimes(1))
    act(() => result.current.setQuery('dos'))
    await waitFor(() => expect(searchPosProductsAction).toHaveBeenCalledTimes(2))

    await act(async () => { second.resolve(ok([searchProduct('new')])) })
    await waitFor(() => expect(result.current.results.map((r) => r.productId)).toEqual(['new']))
    await act(async () => { first.resolve(ok([searchProduct('old')])) })

    await waitFor(() => expect(result.current.isPending).toBe(false))
    expect(result.current.results.map((r) => r.productId)).toEqual(['new'])
  })

  it('clearing the text empties the list and drops the answer in flight', async () => {
    const pending = deferred<ServerResponse<PosSearchProduct[]>>()
    impl = () => pending.promise

    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-1'), { wrapper })

    act(() => result.current.setQuery('remera'))
    await waitFor(() => expect(searchPosProductsAction).toHaveBeenCalledTimes(1))
    act(() => result.current.setQuery(''))
    await act(async () => { pending.resolve(ok([searchProduct('late')])) })

    await waitFor(() => expect(result.current.isPending).toBe(false))
    expect(result.current.results).toEqual([])
  })

  it('no network (the action rejects): empty list, no exception, isPending false', async () => {
    impl = async () => { throw new TypeError('Failed to fetch') }

    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-1'), { wrapper })

    act(() => result.current.setQuery('remera'))
    await waitFor(() => expect(searchPosProductsAction).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(result.current.isPending).toBe(false))

    expect(boundaryErrors).toHaveLength(0)
    expect(result.current.results).toEqual([])
  })

  it('a failure after a good search leaves an empty list (no stale rows)', async () => {
    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-1'), { wrapper })

    act(() => result.current.setQuery('remera'))
    await waitFor(() => expect(result.current.results).toHaveLength(1))

    impl = async () => { throw new TypeError('Failed to fetch') }
    act(() => result.current.setQuery('remeras'))
    await waitFor(() => expect(searchPosProductsAction).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(result.current.results).toEqual([]))
    expect(boundaryErrors).toHaveLength(0)
  })

  it('an error answer (no access): empty list', async () => {
    impl = async () => fail()

    const usePosProductSearch = await load()
    const { result } = renderHook(() => usePosProductSearch('store-1', 'branch-1'), { wrapper })

    act(() => result.current.setQuery('remera'))
    await waitFor(() => expect(searchPosProductsAction).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(result.current.isPending).toBe(false))

    expect(boundaryErrors).toHaveLength(0)
    expect(result.current.results).toEqual([])
  })

  it('changing the branch searches again with the new branch', async () => {
    const usePosProductSearch = await load()
    const { result, rerender } = renderHook(({ branchId }) => usePosProductSearch('store-1', branchId), {
      wrapper,
      initialProps: { branchId: 'branch-1' as string | null },
    })

    act(() => result.current.setQuery('remera'))
    await waitFor(() => expect(searchPosProductsAction).toHaveBeenCalledTimes(1))

    rerender({ branchId: 'branch-2' })
    await waitFor(() => expect(searchPosProductsAction).toHaveBeenCalledTimes(2))
    expect(searchPosProductsAction).toHaveBeenLastCalledWith({ storeId: 'store-1', branchId: 'branch-2', query: 'remera' })
  })
})
