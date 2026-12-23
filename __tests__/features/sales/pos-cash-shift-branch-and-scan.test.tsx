/**
 * POS Branch Selector, Branch List and Scanner with a Cash Shift
 * (cash registers stage 9, spec §6.1, R-12; rewritten for the POS startup, fast-load stage 2)
 *
 * The branches no longer come from the selector's own request: `PosStartupProvider` (REAL here,
 * with the REAL `SelectedStoreProvider`; only its two server actions are replaced) holds them and
 * `usePosSelectionSync` (REAL) makes the choice, so the selector is a view.
 * - PosContextSelector (the branch part, `usePosBranchChoice`): with an open shift it pins the
 *   shift's branch, shows it locked in the menu and ignores the W shortcut; without one it picks
 *   the branch this person last chose at this store (localStorage), and a remembered branch that
 *   is no longer active (archived) falls back to the main one. Remounting it asks for nothing.
 * - usePosBranchesState: `ready`; `error` when the branches part or the whole store fails;
 *   `reload` asks the branches part again; a failed reload keeps the list; another store's list
 *   is never shown.
 * - usePosBarcodeHandler: while the sale is blocked ("Obligatorio" without a
 *   shift) a scan only warns and never reaches the server; without the flag it
 *   works as before.
 */

import { act, cleanup, fireEvent, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'


import {
  DEFAULT_BRANCHES,
  errorResponse,
  makeBranch,
  makeStartup,
  makeStore,
  makeStoreData,
  okResponse,
} from '@/__tests__/helpers/pos-startup-fixtures'
import { render } from '@/__tests__/helpers/render-with-intl'
import type { GetMyCashShiftResult, PosCashShiftContextValue } from '@/features/cash-registers/types/cash-registers.types'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import type { PosStartup, PosStoreData } from '@/features/sales/types/pos-startup.types'
import type { CartItem, PosBranch, PosVariantResult } from '@/features/sales/types/pos.types'
import messages from '@/messages/es.json'

import type { ReactNode } from 'react'


const STORE_ID = 'store-1'
const USER_ID = 'user-1'
const STORE = makeStore(STORE_ID, 'Tienda')

let startupImpl: () => Promise<ServerResponse<PosStartup>>
const getPosStartupAction = mock(() => startupImpl())
let storeDataImpl: (input: { storeId: string; sections?: string[] }) => Promise<ServerResponse<PosStoreData>>
const getPosStoreDataAction = mock((input: { storeId: string; sections?: string[] }) => storeDataImpl(input))
mock.module('@/features/sales/actions/get-pos-startup.action', () => ({ getPosStartupAction }))
mock.module('@/features/sales/actions/get-pos-store-data.action', () => ({ getPosStoreDataAction }))
// `readLocalShift` lives in the shift hook, which imports this server action
mock.module('@/features/cash-registers/actions/get-my-cash-shift.action', () => ({
  getMyCashShiftAction: async () => errorResponse(),
}))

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

beforeEach(() => {
  getPosStartupAction.mockClear()
  getPosStoreDataAction.mockClear()
  getVariantByBarcodeAction.mockClear()
  toasts.length = 0
  window.localStorage.clear()
  startupImpl = async () => okResponse(makeStartup([STORE], STORE_ID))
  storeDataImpl = async ({ storeId }) => okResponse(makeStoreData(storeId))
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

describe('PosContextSelector: the branch', () => {
  async function renderSelector(shift: GetMyCashShiftResult['shift']) {
    const { PosContextSelector } = await import('@/features/sales/components/pos-context-selector')
    const { PosCashShiftContext } = await import('@/features/cash-registers/context/pos-cash-shift-context')
    const { PosStartupProvider } = await import('@/features/sales/context/pos-startup-context')
    const { SelectedStoreProvider } = await import('@/features/sales/context/selected-store-context')
    const { SelectedBranchProvider } = await import('@/features/sales/context/selected-branch-context')
    const { useSelectedBranch } = await import('@/features/sales/hooks/use-selected-branch')
    const { usePosSelectionSync } = await import('@/features/sales/hooks/use-pos-selection-sync')

    const branchRef: { current: ReturnType<typeof useSelectedBranch> | null } = { current: null }
    // What `PosPageContentInner` does once for the screen
    function Sync() {
      usePosSelectionSync()
      branchRef.current = useSelectedBranch()
      return null
    }
    function Screen({ withSelector }: { withSelector: boolean }) {
      return (
        <SelectedStoreProvider>
          <SelectedBranchProvider>
            <PosStartupProvider>
              <PosCashShiftContext.Provider value={shiftCtx(shift)}>
                <Sync />
                {withSelector && <PosContextSelector />}
              </PosCashShiftContext.Provider>
            </PosStartupProvider>
          </SelectedBranchProvider>
        </SelectedStoreProvider>
      )
    }
    const view = render(<Screen withSelector />)
    const setWithSelector = (withSelector: boolean) => view.rerender(<Screen withSelector={withSelector} />)
    return { view, branchRef, setWithSelector }
  }

  // The selector's button names the store and the branch it sells from
  function selectorButton(view: ReturnType<typeof render>, branch: string): HTMLButtonElement {
    return view.getByRole('button', { name: new RegExp(`, ${branch}$`) }) as HTMLButtonElement
  }

  it('with an open shift pins the shift\'s branch (over the remembered one) and shows it locked', async () => {
    window.localStorage.setItem(`pos:lastBranch:${USER_ID}:${STORE_ID}`, 'main')
    startupImpl = async () => okResponse(makeStartup([STORE], STORE_ID))
    const { view, branchRef } = await renderSelector(OPEN_SHIFT_AT_NORTH)

    await waitFor(() => expect(branchRef.current?.selectedBranch?.id).toBe('north'))
    await waitFor(() => expect(selectorButton(view, 'Norte')).toBeTruthy())

    // Q still opens the menu (the store can change); the branch part says why it is fixed
    act(() => { document.dispatchEvent(new Event('shortcuts:pos:openStore')) })
    const lockReason = messages.store.sales.pos.branchLockedByShift.replace('{register}', 'Caja 2')
    await waitFor(() => expect(document.body.textContent).toContain(lockReason))
    expect(view.queryByText('Centro (Principal)')).toBeNull()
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
    expect(selectorButton(view, 'Centro').disabled).toBe(false)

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

  it('remounting the selector (blueprint sheet <-> full screen) asks for nothing and keeps the branch', async () => {
    const { view, branchRef, setWithSelector } = await renderSelector(null)
    await waitFor(() => expect(branchRef.current?.selectedBranch?.id).toBe('main'))
    act(() => { document.dispatchEvent(new Event('shortcuts:pos:openBranch')) })
    fireEvent.click(await waitFor(() => view.getByText('Norte')))
    await waitFor(() => expect(branchRef.current?.selectedBranch?.id).toBe('north'))

    setWithSelector(false)
    setWithSelector(true)
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)) })

    expect(branchRef.current?.selectedBranch?.id).toBe('north')
    expect(selectorButton(view, 'Norte')).toBeTruthy()
    expect(getPosStartupAction).toHaveBeenCalledTimes(1)
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
  })

  it('while the branches are on their way it shows a skeleton, not a branch name', async () => {
    let release: (value: ServerResponse<PosStartup>) => void = () => {}
    startupImpl = () => new Promise((resolve) => { release = resolve })
    const { view, branchRef } = await renderSelector(null)

    expect(view.queryByRole('button')).toBeNull()
    expect(branchRef.current?.selectedBranch).toBeNull()

    await act(async () => { release(okResponse(makeStartup([STORE], STORE_ID))) })
    await waitFor(() => expect(branchRef.current?.selectedBranch?.id).toBe('main'))
    expect(view.getAllByRole('button').length).toBeGreaterThan(0)
  })
})

describe('usePosBranchesState', () => {
  async function renderBranches(fixedStoreId?: string) {
    const { PosStartupProvider } = await import('@/features/sales/context/pos-startup-context')
    const { SelectedStoreProvider } = await import('@/features/sales/context/selected-store-context')
    const { usePosBranchesState } = await import('@/features/sales/hooks/use-pos-branches')
    const { useSelectedStore } = await import('@/features/sales/hooks/use-selected-store')

    const wrapper = ({ children }: { children: ReactNode }) => (
      <SelectedStoreProvider>
        <PosStartupProvider>{children}</PosStartupProvider>
      </SelectedStoreProvider>
    )
    // The branches of the store the screen is on (what the cash dialog and the checkout read)
    return renderHook(
      () => {
        const store = useSelectedStore()
        return { ...usePosBranchesState(fixedStoreId ?? store.selectedStore?.id), store }
      },
      { wrapper },
    )
  }

  it('reads the startup\'s branches: loading, then ready, with no request of its own', async () => {
    const { result } = await renderBranches(STORE_ID)

    // Asked for before the startup answered: "loading", and nothing of another store
    expect(result.current.status).toBe('loading')
    expect(result.current.branches).toEqual([])
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.branches.map((b: PosBranch) => b.id)).toEqual(['main', 'north'])
    expect(getPosStartupAction).toHaveBeenCalledTimes(1)
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
  })

  it('without a store: idle, empty, and no request for any store\'s data', async () => {
    startupImpl = async () => okResponse(makeStartup([], null))
    const { result } = await renderBranches()
    await waitFor(() => expect(result.current.store.isLoadingStore).toBe(false))

    expect(result.current.status).toBe('idle')
    expect(result.current.branches).toEqual([])
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
  })

  it('the hook called with no store id is "idle" whatever the provider holds', async () => {
    const { usePosBranchesState } = await import('@/features/sales/hooks/use-pos-branches')
    const { PosStartupContext } = await import('@/features/sales/context/pos-startup-context')
    const { result } = renderHook(() => usePosBranchesState(undefined), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <PosStartupContext.Provider
          value={{ startup: 'ready', stores: [], ownerId: null, storeData: null, reloadBranches: () => {}, refreshSaleNumber: async () => {}, refreshCheckoutData: async () => null }}
        >
          {children}
        </PosStartupContext.Provider>
      ),
    })
    expect(result.current.status).toBe('idle')
    expect(result.current.branches).toEqual([])
  })

  it('a startup whose store gave no access (`dataError`): "error" with an empty list', async () => {
    startupImpl = async () => okResponse(makeStartup([STORE], STORE_ID, { dataError: true }))
    const { result } = await renderBranches()

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.branches).toEqual([])
  })

  it('a branches part that failed: "error", no unhandled rejection, and reload asks only the branches and recovers', async () => {
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => { unhandled.push(reason) }
    process.on('unhandledRejection', onUnhandled)
    try {
      startupImpl = async () => okResponse(makeStartup([STORE], STORE_ID, { branches: null }))
      const { result } = await renderBranches()
      await waitFor(() => expect(result.current.status).toBe('error'))
      expect(result.current.branches).toEqual([])

      storeDataImpl = async ({ storeId }) => okResponse({ storeId, branches: { ok: true, value: [makeBranch('main', 'Centro', true)] } })
      act(() => { result.current.reload() })
      await waitFor(() => expect(result.current.status).toBe('ready'))

      expect(result.current.branches.map((b: PosBranch) => b.id)).toEqual(['main'])
      expect(getPosStoreDataAction).toHaveBeenCalledTimes(1)
      expect(getPosStoreDataAction).toHaveBeenCalledWith({ storeId: STORE_ID, sections: ['branches'] })
      await new Promise((resolve) => setTimeout(resolve, 10))
      expect(unhandled).toEqual([])
    } finally {
      process.off('unhandledRejection', onUnhandled)
    }
  })

  it('a reload that throws (no network): no unhandled rejection, the list it had is kept', async () => {
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => { unhandled.push(reason) }
    process.on('unhandledRejection', onUnhandled)
    try {
      const { result } = await renderBranches()
      await waitFor(() => expect(result.current.status).toBe('ready'))

      storeDataImpl = async () => { throw new Error('Failed to fetch') }
      act(() => { result.current.reload() })
      await waitFor(() => expect(result.current.status).toBe('error'))

      expect(result.current.branches.map((b: PosBranch) => b.id)).toEqual(['main', 'north'])
      await new Promise((resolve) => setTimeout(resolve, 10))
      expect(unhandled).toEqual([])
    } finally {
      process.off('unhandledRejection', onUnhandled)
    }
  })

  it('a failed reload of the same store keeps the list it had', async () => {
    const { result } = await renderBranches()
    await waitFor(() => expect(result.current.status).toBe('ready'))

    storeDataImpl = async ({ storeId }) => okResponse({ storeId, branches: { ok: false } })
    act(() => { result.current.reload() })
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.branches.map((b: PosBranch) => b.id)).toEqual(['main', 'north'])
  })

  it('never shows the previous store\'s branches after the store changes', async () => {
    const STORE_2 = makeStore('store-2')
    startupImpl = async () => okResponse(makeStartup([STORE, STORE_2], STORE_ID, { branches: [makeBranch('main', 'Centro', true)] }))
    storeDataImpl = async ({ storeId }) => okResponse(makeStoreData(storeId, { branches: [makeBranch('other', 'Otra', true)] }))
    const { result } = await renderBranches()
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.branches.map((b: PosBranch) => b.id)).toEqual(['main'])

    act(() => { result.current.store.setSelectedStore(STORE_2) })

    expect(result.current.branches).toEqual([])
    await waitFor(() => expect(result.current.branches.map((b: PosBranch) => b.id)).toEqual(['other']))
    expect(result.current.status).toBe('ready')
    expect(getPosStoreDataAction).toHaveBeenCalledTimes(1)
  })

  it('a store change that fails: "error" with an empty list (the old store\'s list is gone)', async () => {
    const STORE_2 = makeStore('store-2')
    startupImpl = async () => okResponse(makeStartup([STORE, STORE_2], STORE_ID))
    const { result } = await renderBranches()
    await waitFor(() => expect(result.current.status).toBe('ready'))
    storeDataImpl = async () => { throw new Error('Failed to fetch') }

    act(() => { result.current.store.setSelectedStore(STORE_2) })

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.branches).toEqual([])
  })

  it('`usePosBranches` is the same list', async () => {
    const { PosStartupProvider } = await import('@/features/sales/context/pos-startup-context')
    const { SelectedStoreProvider } = await import('@/features/sales/context/selected-store-context')
    const { usePosBranches } = await import('@/features/sales/hooks/use-pos-branches')
    const { result } = renderHook(() => usePosBranches(STORE_ID), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <SelectedStoreProvider>
          <PosStartupProvider>{children}</PosStartupProvider>
        </SelectedStoreProvider>
      ),
    })
    await waitFor(() => expect(result.current.map((b: PosBranch) => b.id)).toEqual(DEFAULT_BRANCHES.map((b) => b.id)))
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

