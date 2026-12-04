/**
 * usePosTopProducts (stage 3 of the fast /new-sale load, Q3 (iii))
 *
 * - `enabled` false: no request. Turning it on loads.
 * - A store change always loads, with no minimum.
 * - POS_SALE_COMPLETED_EVENT reloads only if at least 5 minutes passed since the last load.
 * - A rejection (no network) never reaches the error boundary and keeps the rows of the same store,
 *   never another store's.
 * - An answer that arrives after a newer request is dropped.
 */

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { Component, type ReactNode } from 'react'

import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import { POS_SALE_COMPLETED_EVENT, POS_TOP_PRODUCTS_MIN_RELOAD_MS } from '@/features/sales/constants/pos'
import type { PosTopProduct } from '@/features/sales/types/pos.types'

type Impl = (storeId: string) => Promise<ServerResponse<PosTopProduct[]>>

function row(id: string): PosTopProduct {
  return { productId: id, productName: id, imageUrl: null, totalSold: 1 } as PosTopProduct
}
function ok(payload: PosTopProduct[]): ServerResponse<PosTopProduct[]> {
  return { hasError: false, message: 'ok', payload }
}

let impl: Impl = async () => ok([row('p-1')])
const getTopProductsAction = mock((storeId: string) => impl(storeId))
mock.module('@/features/sales/actions/get-top-products.action', () => ({ getTopProductsAction }))

const boundaryErrors: unknown[] = []
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) { boundaryErrors.push(error) }
  render() { return this.state.failed ? null : this.props.children }
}
const wrapper = ({ children }: { children: ReactNode }) => <Boundary>{children}</Boundary>

let now = 1_000_000
let nowSpy: ReturnType<typeof spyOn>

function fireSaleCompleted() {
  window.dispatchEvent(new Event(POS_SALE_COMPLETED_EVENT))
}

async function load() {
  const { usePosTopProducts } = await import('@/features/sales/hooks/use-pos-top-products')
  return usePosTopProducts
}

beforeEach(() => {
  getTopProductsAction.mockClear()
  impl = async () => ok([row('p-1')])
  boundaryErrors.length = 0
  now = 1_000_000
  nowSpy = spyOn(Date, 'now').mockImplementation(() => now)
})

afterEach(() => {
  cleanup()
  nowSpy.mockRestore()
})

describe('usePosTopProducts', () => {
  it('loads on mount for the store', async () => {
    const usePosTopProducts = await load()
    const { result } = renderHook(() => usePosTopProducts('store-1'), { wrapper })

    await waitFor(() => expect(result.current.topProducts.map((p) => p.productId)).toEqual(['p-1']))
    expect(getTopProductsAction).toHaveBeenCalledTimes(1)
    expect(getTopProductsAction).toHaveBeenCalledWith('store-1')
  })

  it('not enabled: no request; enabling it loads once', async () => {
    const usePosTopProducts = await load()
    const { result, rerender } = renderHook(({ enabled }) => usePosTopProducts('store-1', enabled), {
      wrapper,
      initialProps: { enabled: false },
    })

    act(() => fireSaleCompleted())
    await new Promise((r) => setTimeout(r, 20))
    expect(getTopProductsAction).not.toHaveBeenCalled()

    rerender({ enabled: true })
    await waitFor(() => expect(result.current.topProducts).toHaveLength(1))
    expect(getTopProductsAction).toHaveBeenCalledTimes(1)
  })

  it('a sale 2 minutes after the load does not reload; one after 5 minutes does', async () => {
    const usePosTopProducts = await load()
    renderHook(() => usePosTopProducts('store-1'), { wrapper })
    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(1))

    now += 2 * 60 * 1000
    act(() => fireSaleCompleted())
    await new Promise((r) => setTimeout(r, 20))
    expect(getTopProductsAction).toHaveBeenCalledTimes(1)

    now += POS_TOP_PRODUCTS_MIN_RELOAD_MS - 2 * 60 * 1000
    act(() => fireSaleCompleted())
    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(2))
  })

  it('the minimum counts from the last load, so a reload restarts the 5 minutes', async () => {
    const usePosTopProducts = await load()
    renderHook(() => usePosTopProducts('store-1'), { wrapper })
    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(1))

    now += POS_TOP_PRODUCTS_MIN_RELOAD_MS
    act(() => fireSaleCompleted())
    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(2))

    now += 60 * 1000
    act(() => fireSaleCompleted())
    await new Promise((r) => setTimeout(r, 20))
    expect(getTopProductsAction).toHaveBeenCalledTimes(2)
  })

  it('a store change always reloads, with no minimum', async () => {
    const usePosTopProducts = await load()
    const { rerender } = renderHook(({ storeId }) => usePosTopProducts(storeId), {
      wrapper,
      initialProps: { storeId: 'store-1' },
    })
    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(1))

    now += 1000
    rerender({ storeId: 'store-2' })
    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(2))
    expect(getTopProductsAction).toHaveBeenLastCalledWith('store-2')
  })

  it('toggling enabled off and on within 5 minutes does not reload the same store', async () => {
    const usePosTopProducts = await load()
    const { rerender } = renderHook(({ enabled }) => usePosTopProducts('store-1', enabled), {
      wrapper,
      initialProps: { enabled: true },
    })
    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(1))

    rerender({ enabled: false })
    now += 60 * 1000
    rerender({ enabled: true })
    await new Promise((r) => setTimeout(r, 20))
    expect(getTopProductsAction).toHaveBeenCalledTimes(1)
  })

  it('the action rejecting does not throw and keeps the rows of the same store', async () => {
    const usePosTopProducts = await load()
    const { result } = renderHook(() => usePosTopProducts('store-1'), { wrapper })
    await waitFor(() => expect(result.current.topProducts).toHaveLength(1))

    impl = async () => { throw new TypeError('Failed to fetch') }
    now += POS_TOP_PRODUCTS_MIN_RELOAD_MS
    act(() => fireSaleCompleted())
    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(result.current.isPending).toBe(false))

    expect(boundaryErrors).toHaveLength(0)
    expect(result.current.topProducts.map((p) => p.productId)).toEqual(['p-1'])
  })

  it('the action rejecting after a store change does not keep the other store rows', async () => {
    const usePosTopProducts = await load()
    const { result, rerender } = renderHook(({ storeId }) => usePosTopProducts(storeId), {
      wrapper,
      initialProps: { storeId: 'store-1' },
    })
    await waitFor(() => expect(result.current.topProducts).toHaveLength(1))

    impl = async () => { throw new TypeError('Failed to fetch') }
    rerender({ storeId: 'store-2' })
    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(result.current.isPending).toBe(false))

    expect(boundaryErrors).toHaveLength(0)
    expect(result.current.topProducts).toEqual([])
  })

  it('drops an answer that arrives after a newer request', async () => {
    let resolveFirst!: (value: ServerResponse<PosTopProduct[]>) => void
    const first = new Promise<ServerResponse<PosTopProduct[]>>((r) => { resolveFirst = r })
    const queue: Promise<ServerResponse<PosTopProduct[]>>[] = [first, Promise.resolve(ok([row('new')]))]
    impl = () => queue.shift() ?? Promise.resolve(ok([]))

    const usePosTopProducts = await load()
    const { result, rerender } = renderHook(({ storeId }) => usePosTopProducts(storeId), {
      wrapper,
      initialProps: { storeId: 'store-1' },
    })
    await waitFor(() => expect(getTopProductsAction).toHaveBeenCalledTimes(1))
    rerender({ storeId: 'store-2' })
    await waitFor(() => expect(result.current.topProducts.map((p) => p.productId)).toEqual(['new']))

    await act(async () => { resolveFirst(ok([row('old')])) })
    await waitFor(() => expect(result.current.isPending).toBe(false))
    expect(result.current.topProducts.map((p) => p.productId)).toEqual(['new'])
  })

  it('without a store never calls the action and clears the rows', async () => {
    const usePosTopProducts = await load()
    const { result, rerender } = renderHook(({ storeId }) => usePosTopProducts(storeId), {
      wrapper,
      initialProps: { storeId: 'store-1' as string | null },
    })
    await waitFor(() => expect(result.current.topProducts).toHaveLength(1))

    rerender({ storeId: null })
    act(() => fireSaleCompleted())

    await waitFor(() => expect(result.current.topProducts).toEqual([]))
    expect(getTopProductsAction).toHaveBeenCalledTimes(1)
  })
})
