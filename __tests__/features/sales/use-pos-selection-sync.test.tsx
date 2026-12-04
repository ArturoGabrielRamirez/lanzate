/**
 * usePosSelectionSync (fast-load stage 2, spec 6.1 "usePosSelectionSync")
 *
 * Which branch the POS sells from, decided once for the screen. The REAL hook with the REAL
 * `SelectedBranchProvider`; the startup and the shift are the contexts they would be, filled by
 * the test (no network involved):
 * - no store: no branch; the branches on their way: "loading"; a failed store or branches: no branch;
 * - when the branches arrive `pickPosBranch` picks (shift's branch > the one already selected >
 *   the remembered one > the main one), whatever the order in which branches and shift arrive;
 * - when the shift arrives or changes after the branches, its branch wins;
 * - a reload of the branches in progress (or a failed one that kept the list) keeps the choice.
 */

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'bun:test'


import { DEFAULT_BRANCHES, makeBranch, makeShiftResult, makeStore, OPEN_SHIFT } from '@/__tests__/helpers/pos-startup-fixtures'
import { PosCashShiftContext } from '@/features/cash-registers/context/pos-cash-shift-context'
import type { PosCashShiftContextValue } from '@/features/cash-registers/types/cash-registers.types'
import { PosStartupContext } from '@/features/sales/context/pos-startup-context'
import { SelectedBranchProvider } from '@/features/sales/context/selected-branch-context'
import { SelectedStoreContext } from '@/features/sales/context/selected-store-context'
import { usePosSelectionSync } from '@/features/sales/hooks/use-pos-selection-sync'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import type { PosStartupContextValue, PosStoreDataState } from '@/features/sales/types/pos-startup.types'
import type { PosStore } from '@/features/sales/types/pos.types'

import type { ReactNode } from 'react'

const USER_ID = 'user-1'
const STORE = makeStore('store-1')
const OTHER_STORE = makeStore('store-2')

/** What the test says the screen holds; read by the wrapper on every render. */
let scenario: {
  store: PosStore | null
  storeData: PosStoreDataState | null
  shift: PosCashShiftContextValue['shift']
  ownerId: string | null
}

function dataOf(overrides: Partial<PosStoreDataState> = {}): PosStoreDataState {
  return {
    storeId: STORE.id,
    status: 'ready',
    branches: DEFAULT_BRANCHES,
    branchesStatus: 'ready',
    checkoutSettings: null,
    nextSaleNumber: null,
    shiftSeed: { result: null, askedReference: null },
    ...overrides,
  }
}

function shiftContext(shift: PosCashShiftContextValue['shift']): PosCashShiftContextValue {
  return {
    status: 'ready',
    data: makeShiftResult({ shift }),
    refresh: async () => null,
    setLocalShift: () => {},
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

function wrapper({ children }: { children: ReactNode }) {
  const startup: PosStartupContextValue = {
    startup: 'ready',
    stores: [],
    ownerId: scenario.ownerId,
    storeData: scenario.storeData,
    reloadBranches: () => {},
    refreshSaleNumber: async () => {},
    refreshCheckoutData: async () => null,
  }
  return (
    <PosCashShiftContext.Provider value={shiftContext(scenario.shift)}>
      <SelectedStoreContext.Provider
        value={{ selectedStore: scenario.store, setSelectedStore: () => {}, isLoadingStore: false, setIsLoadingStore: () => {} }}
      >
        <SelectedBranchProvider>
          <PosStartupContext.Provider value={startup}>{children}</PosStartupContext.Provider>
        </SelectedBranchProvider>
      </SelectedStoreContext.Provider>
    </PosCashShiftContext.Provider>
  )
}

function renderSync() {
  return renderHook(
    () => {
      usePosSelectionSync()
      return useSelectedBranch()
    },
    { wrapper },
  )
}

beforeEach(() => {
  window.localStorage.clear()
  scenario = { store: STORE, storeData: dataOf(), shift: null, ownerId: USER_ID }
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

describe('usePosSelectionSync: no branch yet', () => {
  it('without a store: no branch, and not "loading"', async () => {
    scenario.store = null
    scenario.storeData = null
    const { result } = renderSync()

    await waitFor(() => expect(result.current.isLoadingBranch).toBe(false))
    expect(result.current.selectedBranch).toBeNull()
  })

  it('the store\'s data has not arrived: "loading", no branch', async () => {
    scenario.storeData = null
    const { result } = renderSync()

    await waitFor(() => expect(result.current.isLoadingBranch).toBe(true))
    expect(result.current.selectedBranch).toBeNull()
  })

  it('the data is "loading" (store change in progress): "loading", no branch', async () => {
    scenario.storeData = dataOf({ status: 'loading', branches: [], branchesStatus: 'loading' })
    const { result } = renderSync()

    await waitFor(() => expect(result.current.isLoadingBranch).toBe(true))
    expect(result.current.selectedBranch).toBeNull()
  })

  it('the data in the provider is of another store: it is not read, "loading"', async () => {
    scenario.storeData = dataOf({ storeId: OTHER_STORE.id, branches: [makeBranch('other', 'Otra', true)] })
    const { result } = renderSync()

    await waitFor(() => expect(result.current.isLoadingBranch).toBe(true))
    expect(result.current.selectedBranch).toBeNull()
  })

  it('the whole store failed (no access, no network): no branch, not "loading"', async () => {
    scenario.storeData = dataOf({ status: 'error', branches: [], branchesStatus: 'error' })
    const { result } = renderSync()

    await waitFor(() => expect(result.current.isLoadingBranch).toBe(false))
    expect(result.current.selectedBranch).toBeNull()
  })

  it('the branches part failed and there is no list: no branch, not "loading"', async () => {
    scenario.storeData = dataOf({ branches: [], branchesStatus: 'error' })
    const { result } = renderSync()

    await waitFor(() => expect(result.current.isLoadingBranch).toBe(false))
    expect(result.current.selectedBranch).toBeNull()
  })

  it('a store with no active branches: no branch', async () => {
    scenario.storeData = dataOf({ branches: [] })
    const { result } = renderSync()

    await waitFor(() => expect(result.current.isLoadingBranch).toBe(false))
    expect(result.current.selectedBranch).toBeNull()
  })

  it('the store goes away (becomes null) after a branch was chosen: the branch is cleared', async () => {
    const { result, rerender } = renderSync()
    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('main'))

    scenario.store = null
    scenario.storeData = null
    rerender()

    await waitFor(() => expect(result.current.selectedBranch).toBeNull())
    expect(result.current.isLoadingBranch).toBe(false)
  })
})

describe('usePosSelectionSync: which branch is picked', () => {
  it('without a shift and nothing remembered: the main branch', async () => {
    const { result } = renderSync()

    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('main'))
    expect(result.current.isLoadingBranch).toBe(false)
  })

  it('the branch this person last chose at this store', async () => {
    window.localStorage.setItem(`pos:lastBranch:${USER_ID}:${STORE.id}`, 'north')
    const { result } = renderSync()

    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('north'))
  })

  it('a remembered branch that is no longer active falls back to the main one', async () => {
    window.localStorage.setItem(`pos:lastBranch:${USER_ID}:${STORE.id}`, 'archived-branch')
    const { result } = renderSync()

    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('main'))
  })

  it('the remembered branch of ANOTHER store is not used', async () => {
    window.localStorage.setItem(`pos:lastBranch:${USER_ID}:${OTHER_STORE.id}`, 'north')
    const { result } = renderSync()

    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('main'))
  })

  it('with the shift already there when the branches arrive: the shift\'s branch beats the remembered one', async () => {
    window.localStorage.setItem(`pos:lastBranch:${USER_ID}:${STORE.id}`, 'main')
    scenario.shift = OPEN_SHIFT
    const { result } = renderSync()

    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('north'))
  })

  it('the shift arrives AFTER the branches: its branch is pinned', async () => {
    const { result, rerender } = renderSync()
    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('main'))

    scenario.shift = OPEN_SHIFT
    rerender()

    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('north'))
  })

  it('the branches arrive AFTER the shift: the shift\'s branch is picked as soon as they do', async () => {
    scenario.shift = OPEN_SHIFT
    scenario.storeData = dataOf({ status: 'loading', branches: [], branchesStatus: 'loading' })
    const { result, rerender } = renderSync()
    await waitFor(() => expect(result.current.isLoadingBranch).toBe(true))
    expect(result.current.selectedBranch).toBeNull()

    scenario.storeData = dataOf()
    rerender()

    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('north'))
    expect(result.current.isLoadingBranch).toBe(false)
  })

  it('a shift whose branch is not in the list pins nothing', async () => {
    scenario.shift = { ...OPEN_SHIFT, branch: { id: 'unknown', name: 'Desconocida' } }
    const { result } = renderSync()

    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('main'))
  })

  it('the branch already selected survives a new list (fullscreen / phone remount keeps the choice)', async () => {
    const { result, rerender } = renderSync()
    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('main'))
    act(() => { result.current.setSelectedBranch(DEFAULT_BRANCHES[1]) })
    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('north'))

    // A new list with the same branches (a re-read of the store's data)
    scenario.storeData = dataOf({ branches: [...DEFAULT_BRANCHES] })
    rerender()
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)) })

    expect(result.current.selectedBranch?.id).toBe('north')
  })

  it('the person changes store: the new store\'s list is picked from, not the old branch', async () => {
    const { result, rerender } = renderSync()
    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('main'))

    scenario.store = OTHER_STORE
    scenario.storeData = dataOf({ storeId: OTHER_STORE.id, branches: [makeBranch('b1', 'Sucursal 1'), makeBranch('b2', 'Casa central', true)] })
    rerender()

    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('b2'))
  })
})

describe('usePosSelectionSync: reloads', () => {
  it('a reload of the branches in progress (list kept, "loading"): the choice stands and it is not "loading"', async () => {
    window.localStorage.setItem(`pos:lastBranch:${USER_ID}:${STORE.id}`, 'north')
    const { result, rerender } = renderSync()
    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('north'))

    scenario.storeData = dataOf({ branchesStatus: 'loading' })
    rerender()
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)) })

    expect(result.current.selectedBranch?.id).toBe('north')
    expect(result.current.isLoadingBranch).toBe(false)
  })

  it('a failed reload that kept the list: the choice stands', async () => {
    const { result, rerender } = renderSync()
    await waitFor(() => expect(result.current.selectedBranch?.id).toBe('main'))

    scenario.storeData = dataOf({ branchesStatus: 'error' })
    rerender()
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)) })

    expect(result.current.selectedBranch?.id).toBe('main')
    expect(result.current.isLoadingBranch).toBe(false)
  })
})
