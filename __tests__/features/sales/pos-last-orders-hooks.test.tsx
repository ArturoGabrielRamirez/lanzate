/**
 * usePosLastOrdersDrawer (cash registers stage 12, spec
 * §6.1, R-11; hallazgo 1 of stage-12-code-review-1)
 *
 * - It reloads on `POS_SALE_COMPLETED_EVENT`, only while open
 *   (closed: no request, neither on mount nor on the event).
 * - Changing `cashShiftId` reloads (it is only a reload key: the action takes
 *   only the store id).
 * - An answer that arrives after a newer request is dropped.
 * - The action rejecting (no network) or answering an error: the hook does
 *   not throw (nothing reaches an error boundary) and keeps the rows shown.
 */

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import { Component, type ReactNode } from 'react'

import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import { POS_SALE_COMPLETED_EVENT } from '@/features/sales/constants/pos'
import type { PosLastOrderDrawerRow } from '@/features/sales/types/pos.types'

type DrawerImpl = (storeId: string) => Promise<ServerResponse<PosLastOrderDrawerRow[]>>

let drawerImpl: DrawerImpl = async () => ok([drawerRow('d-1')])
const getPosLastOrdersForDrawerAction = mock((storeId: string) => drawerImpl(storeId))
mock.module('@/features/sales/actions/get-last-orders-for-drawer.action', () => ({ getPosLastOrdersForDrawerAction }))

function ok<T>(payload: T): ServerResponse<T> {
  return { hasError: false, message: 'sales.lastOrders.fetched', payload }
}
function fail<T>(): ServerResponse<T> {
  return { hasError: true, message: 'global.errors.unexpected', payload: null }
}

function drawerRow(id: string): PosLastOrderDrawerRow {
  return {
    id,
    saleNumber: 1,
    total: 100,
    currency: 'ARS',
    lifecycleStatus: 'COMPLETED',
    paymentStatus: 'PAID',
    paymentMethods: ['CASH'],
    customMethodLabels: {},
    createdAt: new Date().toISOString(),
  } as PosLastOrderDrawerRow
}

/** A promise the test resolves by hand, to control which answer arrives first. */
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => { resolve = r })
  return { promise, resolve }
}

/** Catches what reaches an error boundary: a rejection inside a transition would land here. */
const boundaryErrors: unknown[] = []
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) { boundaryErrors.push(error) }
  render() { return this.state.failed ? null : this.props.children }
}
const wrapper = ({ children }: { children: ReactNode }) => <Boundary>{children}</Boundary>

function fireSaleCompleted() {
  window.dispatchEvent(new Event(POS_SALE_COMPLETED_EVENT))
}

beforeEach(() => {
  getPosLastOrdersForDrawerAction.mockClear()
  drawerImpl = async () => ok([drawerRow('d-1')])
  boundaryErrors.length = 0
})

afterEach(cleanup)

describe('usePosLastOrdersDrawer', () => {
  async function load() {
    const { usePosLastOrdersDrawer } = await import('@/features/sales/hooks/use-pos-last-orders-drawer')
    return usePosLastOrdersDrawer
  }

  it('closed: no request on mount nor on POS_SALE_COMPLETED_EVENT', async () => {
    const usePosLastOrdersDrawer = await load()
    renderHook(() => usePosLastOrdersDrawer('store-1', false), { wrapper })

    act(() => fireSaleCompleted())
    await new Promise((r) => setTimeout(r, 20))
    expect(getPosLastOrdersForDrawerAction).not.toHaveBeenCalled()
  })

  it('open: loads, and reloads on POS_SALE_COMPLETED_EVENT', async () => {
    const usePosLastOrdersDrawer = await load()
    const { result } = renderHook(() => usePosLastOrdersDrawer('store-1', true), { wrapper })
    await waitFor(() => expect(result.current.orders.map((o) => o.id)).toEqual(['d-1']))

    drawerImpl = async () => ok([drawerRow('d-2'), drawerRow('d-1')])
    act(() => fireSaleCompleted())

    await waitFor(() => expect(result.current.orders.map((o) => o.id)).toEqual(['d-2', 'd-1']))
    expect(getPosLastOrdersForDrawerAction).toHaveBeenCalledTimes(2)
  })

  it('closing it stops listening; reopening loads again', async () => {
    const usePosLastOrdersDrawer = await load()
    const { rerender } = renderHook(({ open }) => usePosLastOrdersDrawer('store-1', open), {
      wrapper,
      initialProps: { open: true },
    })
    await waitFor(() => expect(getPosLastOrdersForDrawerAction).toHaveBeenCalledTimes(1))

    rerender({ open: false })
    act(() => fireSaleCompleted())
    await new Promise((r) => setTimeout(r, 20))
    expect(getPosLastOrdersForDrawerAction).toHaveBeenCalledTimes(1)

    rerender({ open: true })
    await waitFor(() => expect(getPosLastOrdersForDrawerAction).toHaveBeenCalledTimes(2))
  })

  it('changing cashShiftId while open reloads; closed it does not', async () => {
    const usePosLastOrdersDrawer = await load()
    const { rerender } = renderHook(
      ({ open, shiftId }) => usePosLastOrdersDrawer('store-1', open, shiftId),
      { wrapper, initialProps: { open: true, shiftId: null as string | null } },
    )
    await waitFor(() => expect(getPosLastOrdersForDrawerAction).toHaveBeenCalledTimes(1))

    rerender({ open: true, shiftId: 'shift-1' })
    await waitFor(() => expect(getPosLastOrdersForDrawerAction).toHaveBeenCalledTimes(2))

    rerender({ open: false, shiftId: 'shift-1' })
    rerender({ open: false, shiftId: 'shift-2' })
    await new Promise((r) => setTimeout(r, 20))
    expect(getPosLastOrdersForDrawerAction).toHaveBeenCalledTimes(2)
    expect(getPosLastOrdersForDrawerAction.mock.calls.every((call) => call.length === 1 && call[0] === 'store-1')).toBe(true)
  })

  it('drops an answer that arrives after a newer request', async () => {
    const first = deferred<ServerResponse<PosLastOrderDrawerRow[]>>()
    const second = deferred<ServerResponse<PosLastOrderDrawerRow[]>>()
    const queue = [first.promise, second.promise]
    drawerImpl = () => queue.shift() ?? Promise.resolve(ok([]))

    const usePosLastOrdersDrawer = await load()
    const { result } = renderHook(() => usePosLastOrdersDrawer('store-1', true), { wrapper })
    await waitFor(() => expect(getPosLastOrdersForDrawerAction).toHaveBeenCalledTimes(1))
    act(() => fireSaleCompleted())
    await waitFor(() => expect(getPosLastOrdersForDrawerAction).toHaveBeenCalledTimes(2))

    await act(async () => { second.resolve(ok([drawerRow('new')])) })
    await waitFor(() => expect(result.current.orders.map((o) => o.id)).toEqual(['new']))
    await act(async () => { first.resolve(ok([drawerRow('old')])) })

    await waitFor(() => expect(result.current.isPending).toBe(false))
    expect(result.current.orders.map((o) => o.id)).toEqual(['new'])
  })

  it('the action rejecting (no network) does not throw and keeps the rows', async () => {
    const usePosLastOrdersDrawer = await load()
    const { result } = renderHook(() => usePosLastOrdersDrawer('store-1', true), { wrapper })
    await waitFor(() => expect(result.current.orders.map((o) => o.id)).toEqual(['d-1']))

    drawerImpl = async () => { throw new TypeError('Failed to fetch') }
    act(() => fireSaleCompleted())
    await waitFor(() => expect(getPosLastOrdersForDrawerAction).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(result.current.isPending).toBe(false))

    expect(boundaryErrors).toHaveLength(0)
    expect(result.current.orders.map((o) => o.id)).toEqual(['d-1'])
  })

  it('an error answer (hasError) keeps the rows', async () => {
    const usePosLastOrdersDrawer = await load()
    const { result } = renderHook(() => usePosLastOrdersDrawer('store-1', true), { wrapper })
    await waitFor(() => expect(result.current.orders).toHaveLength(1))

    drawerImpl = async () => fail()
    act(() => { result.current.refresh() })
    await waitFor(() => expect(getPosLastOrdersForDrawerAction).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(result.current.isPending).toBe(false))

    expect(boundaryErrors).toHaveLength(0)
    expect(result.current.orders.map((o) => o.id)).toEqual(['d-1'])
  })
})
