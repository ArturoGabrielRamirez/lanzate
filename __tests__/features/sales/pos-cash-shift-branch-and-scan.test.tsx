/**
 * POS Branch Selector, Branch List and Scanner with a Cash Shift
 * (cash registers stage 9, spec §6.1, R-12)
 *
 * - PosBranchSelector: with an open shift it pins the shift's branch, is
 *   disabled and ignores the W shortcut; without one it picks the branch this
 *   person last chose at this store (localStorage), and a remembered branch that
 *   is no longer active (archived) falls back to the main one.
 * - usePosBranchesState: `ready`, `error` when the action fails or throws (no
 *   unhandled rejection), `reload`, and another store's list is never shown.
 * - usePosBarcodeHandler: while the sale is blocked ("Obligatorio" without a
 *   shift) a scan only warns and never reaches the server; without the flag it
 *   works as before.
 */

import { act, cleanup, fireEvent, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { render } from '@/__tests__/helpers/render-with-intl'
import type { GetMyCashShiftResult, PosCashShiftContextValue } from '@/features/cash-registers/types/cash-registers.types'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import type { CartItem, PosBranch, PosStore, PosVariantResult, SelectedBranchContextType } from '@/features/sales/types/pos.types'
import type { SerializedBranch } from '@/features/stores/types/branch'
import messages from '@/messages/es.json'


const STORE_ID = 'store-1'
const USER_ID = 'user-1'

function serializedBranch(id: string, name: string, isMain = false): SerializedBranch {
  return { id, name, isMain, supportsDelivery: false, supportsPickup: true } as unknown as SerializedBranch
}

let branchesImpl: (storeId: string) => Promise<ServerResponse<SerializedBranch[]>> = async () => ({
  hasError: false,
  message: '',
  payload: [serializedBranch('main', 'Centro', true), serializedBranch('north', 'Norte')],
})
const getStoreBranchesAction = mock((storeId: string) => branchesImpl(storeId))
mock.module('@/features/stores/actions/get-store-branches.action', () => ({ getStoreBranchesAction }))

mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => USER_ID }))

const getVariantByBarcodeAction = mock(async (): Promise<ServerResponse<PosVariantResult>> => ({
  hasError: false,
  message: '',
  payload: {
    variantId: 'v1',
    productId: 'p1',
    productName: 'Yerba',
    variantLabel: null,
    price: 100,
    cost: 50,
    trackInventory: false,
    totalStock: 10,
    imageUrl: null,
  } as unknown as PosVariantResult,
}))
mock.module('@/features/products/actions/get-variant-by-barcode.action', () => ({ getVariantByBarcodeAction }))

const toasts: { kind: string; message: string }[] = []
mock.module('sonner', () => ({
  toast: {
    error: (message: string) => { toasts.push({ kind: 'error', message }) },
    success: (message: string) => { toasts.push({ kind: 'success', message }) },
    warning: (message: string) => { toasts.push({ kind: 'warning', message }) },
  },
}))

const OPEN_SHIFT_AT_NORTH: NonNullable<GetMyCashShiftResult['shift']> = {
  shiftId: 'shift-1',
  register: { id: 'register-1', name: 'Caja 2' },
  branch: { id: 'north', name: 'Norte' },
  openedAt: new Date('2026-11-12T12:12:00Z'),
  salesCount: 0,
  movements: [],
  pendingSupplierPayments: [],
}

function shiftCtx(shift: GetMyCashShiftResult['shift']): PosCashShiftContextValue {
  return {
    status: 'ready',
    data: { settings: { mode: 'OPTIONAL', blindClose: false }, shift, canOperate: true, isSupervisor: false, isOwner: false },
    refresh: async () => null,
    mode: 'OPTIONAL',
    shift,
    cashShiftId: shift?.shiftId ?? null,
    isSaleBlocked: false,
    isSaleGatePending: false,
    isOpenDialogOpen: false,
    setOpenDialogOpen: () => {},
    requestOpenDialog: () => {},
  }
}

const store = { id: STORE_ID, name: 'Tienda', subdomain: 'tienda' } as PosStore

beforeEach(() => {
  getStoreBranchesAction.mockClear()
  getVariantByBarcodeAction.mockClear()
  toasts.length = 0
  window.localStorage.clear()
  branchesImpl = async () => ({
    hasError: false,
    message: '',
    payload: [serializedBranch('main', 'Centro', true), serializedBranch('north', 'Norte')],
  })
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

describe('PosBranchSelector', () => {
  async function renderSelector(shift: GetMyCashShiftResult['shift']) {
    const { PosBranchSelector } = await import('@/features/sales/components/pos-branch-selector')
    const { PosCashShiftContext } = await import('@/features/cash-registers/context/pos-cash-shift-context')
    const { SelectedStoreContext } = await import('@/features/sales/context/selected-store-context')
    const { SelectedBranchProvider } = await import('@/features/sales/context/selected-branch-context')
    const { useSelectedBranch } = await import('@/features/sales/hooks/use-selected-branch')

    const branchRef: { current: SelectedBranchContextType | null } = { current: null }
    function Probe({ onValue }: { onValue: (value: SelectedBranchContextType) => void }) {
      onValue(useSelectedBranch())
      return null
    }
    const view = render(
      <PosCashShiftContext.Provider value={shiftCtx(shift)}>
        <SelectedStoreContext.Provider
          value={{ selectedStore: store, setSelectedStore: () => {}, isLoadingStore: false, setIsLoadingStore: () => {} }}
        >
          <SelectedBranchProvider>
            <PosBranchSelector />
            <Probe onValue={(value) => { branchRef.current = value }} />
          </SelectedBranchProvider>
        </SelectedStoreContext.Provider>
      </PosCashShiftContext.Provider>,
    )
    return { view, branchRef }
  }

  function selectorButton(view: ReturnType<typeof render>): HTMLButtonElement {
    return view.getAllByRole('button')[0] as HTMLButtonElement
  }

  it('with an open shift pins the shift\'s branch (over the remembered one) and is disabled', async () => {
    window.localStorage.setItem(`pos:lastBranch:${USER_ID}:${STORE_ID}`, 'main')
    const { view, branchRef } = await renderSelector(OPEN_SHIFT_AT_NORTH)

    await waitFor(() => expect(branchRef.current?.selectedBranch?.id).toBe('north'))
    await waitFor(() => expect(selectorButton(view).disabled).toBe(true))
    expect(view.getByText('Norte')).toBeTruthy()
  })

  it('with an open shift the W shortcut does not open the branch list', async () => {
    const { view, branchRef } = await renderSelector(OPEN_SHIFT_AT_NORTH)
    await waitFor(() => expect(branchRef.current?.selectedBranch?.id).toBe('north'))

    act(() => { document.dispatchEvent(new Event('shortcuts:pos:openBranch')) })

    expect(view.queryByText('Centro (Principal)')).toBeNull()
    expect(document.body.textContent).not.toContain(messages.store.sales.pos.changeBranch)
  })

  it('without a shift: enabled, and the W shortcut opens the branch list', async () => {
    const { view, branchRef } = await renderSelector(null)
    await waitFor(() => expect(branchRef.current?.selectedBranch?.id).toBe('main'))
    expect(selectorButton(view).disabled).toBe(false)

    act(() => { document.dispatchEvent(new Event('shortcuts:pos:openBranch')) })
    await waitFor(() => expect(document.body.textContent).toContain(messages.store.sales.pos.changeBranch))
  })

  it('without a shift picks the branch this person last chose at this store', async () => {
    window.localStorage.setItem(`pos:lastBranch:${USER_ID}:${STORE_ID}`, 'north')
    const { branchRef } = await renderSelector(null)
    await waitFor(() => expect(branchRef.current?.selectedBranch?.id).toBe('north'))
  })

  it('a remembered branch that was archived (not in the active list) falls back to the main one', async () => {
    window.localStorage.setItem(`pos:lastBranch:${USER_ID}:${STORE_ID}`, 'archived-branch')
    const { branchRef } = await renderSelector(null)
    await waitFor(() => expect(branchRef.current?.selectedBranch?.id).toBe('main'))
  })

  it('without a shift, picking a branch remembers it for this person and store', async () => {
    const { view, branchRef } = await renderSelector(null)
    await waitFor(() => expect(branchRef.current?.selectedBranch?.id).toBe('main'))

    act(() => { document.dispatchEvent(new Event('shortcuts:pos:openBranch')) })
    const item = await waitFor(() => view.getByText('Norte'))
    fireEvent.click(item)

    await waitFor(() => expect(window.localStorage.getItem(`pos:lastBranch:${USER_ID}:${STORE_ID}`)).toBe('north'))
    await waitFor(() => expect(branchRef.current?.selectedBranch?.id).toBe('north'))
  })
})

describe('usePosBranchesState', () => {
  it('loads the branches: loading, then ready', async () => {
    const { usePosBranchesState } = await import('@/features/sales/hooks/use-pos-branches')
    const { result } = renderHook(() => usePosBranchesState(STORE_ID))

    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.branches.map((b: PosBranch) => b.id)).toEqual(['main', 'north'])
  })

  it('without a store: idle, no request', async () => {
    const { usePosBranchesState } = await import('@/features/sales/hooks/use-pos-branches')
    const { result } = renderHook(() => usePosBranchesState(undefined))
    expect(result.current.status).toBe('idle')
    expect(result.current.branches).toEqual([])
    expect(getStoreBranchesAction).not.toHaveBeenCalled()
  })

  it('an action that answers an error: "error" with an empty list', async () => {
    branchesImpl = async () => ({ hasError: true, message: 'errors.store.notFound', payload: null })
    const { usePosBranchesState } = await import('@/features/sales/hooks/use-pos-branches')
    const { result } = renderHook(() => usePosBranchesState(STORE_ID))
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.branches).toEqual([])
  })

  it('an action that throws (no network): "error", no unhandled rejection, and reload retries', async () => {
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => { unhandled.push(reason) }
    process.on('unhandledRejection', onUnhandled)
    try {
      branchesImpl = async () => { throw new Error('Failed to fetch') }
      const { usePosBranchesState } = await import('@/features/sales/hooks/use-pos-branches')
      const { result } = renderHook(() => usePosBranchesState(STORE_ID))
      await waitFor(() => expect(result.current.status).toBe('error'))

      branchesImpl = async () => ({ hasError: false, message: '', payload: [serializedBranch('main', 'Centro', true)] })
      act(() => { result.current.reload() })
      await waitFor(() => expect(result.current.status).toBe('ready'))
      expect(result.current.branches.map((b: PosBranch) => b.id)).toEqual(['main'])
      expect(getStoreBranchesAction).toHaveBeenCalledTimes(2)
      await new Promise((resolve) => setTimeout(resolve, 10))
      expect(unhandled).toEqual([])
    } finally {
      process.off('unhandledRejection', onUnhandled)
    }
  })

  it('a failed reload of the same store keeps the list it had', async () => {
    const { usePosBranchesState } = await import('@/features/sales/hooks/use-pos-branches')
    const { result } = renderHook(() => usePosBranchesState(STORE_ID))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    branchesImpl = async () => ({ hasError: true, message: 'x', payload: null })
    act(() => { result.current.reload() })
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.branches.map((b: PosBranch) => b.id)).toEqual(['main', 'north'])
  })

  it('never shows the previous store\'s branches after the store changes', async () => {
    branchesImpl = async (storeId) => ({
      hasError: false,
      message: '',
      payload: storeId === STORE_ID ? [serializedBranch('main', 'Centro', true)] : [serializedBranch('other', 'Otra', true)],
    })
    const { usePosBranchesState } = await import('@/features/sales/hooks/use-pos-branches')
    const { result, rerender } = renderHook(({ storeId }) => usePosBranchesState(storeId), {
      initialProps: { storeId: STORE_ID as string | undefined },
    })
    await waitFor(() => expect(result.current.status).toBe('ready'))

    rerender({ storeId: 'store-2' })
    expect(result.current.branches).toEqual([])
    await waitFor(() => expect(result.current.branches.map((b: PosBranch) => b.id)).toEqual(['other']))
  })
})

describe('usePosBarcodeHandler', () => {
  async function renderHandler(isSaleBlocked: boolean | undefined) {
    const { usePosBarcodeHandler } = await import('@/features/sales/hooks/use-pos-barcode-handler')
    const cart: { items: CartItem[] } = { items: [] }
    const setCartItems = (update: CartItem[] | ((prev: CartItem[]) => CartItem[])) => {
      cart.items = typeof update === 'function' ? update(cart.items) : update
    }
    const ref: { handleScan: ((code: string) => void) | null } = { handleScan: null }
    const onHandleScan = (handleScan: (code: string) => void) => { ref.handleScan = handleScan }
    function Probe({ blocked, onValue }: { blocked: boolean | undefined; onValue: (handleScan: (code: string) => void) => void }) {
      const params = {
        storeId: STORE_ID,
        isCheckoutOpen: false,
        setCartItems,
        setQuery: () => {},
        ...(blocked === undefined ? {} : { isSaleBlocked: blocked }),
      }
      onValue(usePosBarcodeHandler(params).handleScan)
      return null
    }
    const view = render(<Probe blocked={isSaleBlocked} onValue={onHandleScan} />)
    const rerender = (blocked: boolean | undefined) => view.rerender(<Probe blocked={blocked} onValue={onHandleScan} />)
    return { ref, cart, rerender }
  }

  const blockedText = messages.store.sales.pos.scanBlockedByCashShift

  it('with the sale blocked, a scan warns and never asks the server nor fills the cart', async () => {
    const { ref, cart } = await renderHandler(true)
    act(() => { ref.handleScan?.('7790001') })
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(getVariantByBarcodeAction).not.toHaveBeenCalled()
    expect(cart.items).toEqual([])
    expect(toasts).toEqual([{ kind: 'warning', message: blockedText }])
  })

  it('without the prop (no cash registers) it works as before: asks the server and adds to the cart', async () => {
    const { ref, cart } = await renderHandler(undefined)
    act(() => { ref.handleScan?.('7790001') })
    await waitFor(() => expect(cart.items).toHaveLength(1))

    expect(getVariantByBarcodeAction).toHaveBeenCalledTimes(1)
    expect(cart.items[0].variantId).toBe('v1')
    expect(toasts.some((t) => t.kind === 'warning')).toBe(false)
  })

  it('once the shift is opened (unblocked), scans add again', async () => {
    const { ref, cart, rerender } = await renderHandler(true)
    act(() => { ref.handleScan?.('7790001') })
    expect(getVariantByBarcodeAction).not.toHaveBeenCalled()

    rerender(false)
    act(() => { ref.handleScan?.('7790001') })
    await waitFor(() => expect(cart.items).toHaveLength(1))
    expect(getVariantByBarcodeAction).toHaveBeenCalledTimes(1)
  })
})

