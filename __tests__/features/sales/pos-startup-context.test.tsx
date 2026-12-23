/**
 * PosStartupProvider (fast-load stage 2, spec 6.1)
 *
 * The REAL provider with the REAL `SelectedStoreProvider`; only the two server actions and the
 * session read are replaced, and the browser storage is the real one (happy-dom), so what the
 * test reads is what the app would remember.
 *
 * - startup: one `getPosStartupAction` (with the remembered store and the device shift
 *   reference), the stores, the chosen store and its data arrive together;
 * - what is remembered (6.1 step 5): the person's choice is, what the startup assigned is not
 *   (a startup that skips to another store, or fails with `dataError`, never overwrites the
 *   remembered store); A -> B -> A remembers B and then A;
 * - store change: only `getPosStoreDataAction` (never the stores again), the data of the
 *   previous store is never shown, a rejected request leaves `status = 'error'`;
 * - race A -> B -> A: the last request wins, in either order of arrival;
 * - `reloadBranches` / `refreshSaleNumber`: only their part, the rest of the state is kept;
 * - `refreshCheckoutData` (stage 9b): one request, the methods are returned (not state), settings and
 *   number are applied only on a refresh, branches and the shift seed are never touched, the guards
 *   drop only the application (the result is returned anyway), and nothing commits or re-renders
 *   when there is nothing to apply.
 */

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'


import {
  deferred,
  errorResponse,
  makeBranch,
  makeCheckoutSettings,
  makeShiftResult,
  makeStartup,
  makeStore,
  makeStoreData,
  okResponse,
  OPEN_SHIFT,
} from '@/__tests__/helpers/pos-startup-fixtures'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import type { PosStartup, PosStoreData } from '@/features/sales/types/pos-startup.types'
import type { PosStore } from '@/features/sales/types/pos.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

import type { ReactNode } from 'react'

const USER_ID = 'user-1'
const STORE_A = makeStore('store-a', 'Tienda A')
const STORE_B = makeStore('store-b', 'Tienda B')
const STORE_C = makeStore('store-c', 'Tienda C')
const STORE_KEY = `pos:lastStore:${USER_ID}`

let startupImpl: (input: { rememberedStoreId: string | null; localShiftReference: string | null }) => Promise<ServerResponse<PosStartup>>
const getPosStartupAction = mock((input: { rememberedStoreId: string | null; localShiftReference: string | null }) => startupImpl(input))
type StoreDataInput = { storeId: string; localShiftReference?: string | null; sections?: string[]; branchId?: string }
let storeDataImpl: (input: StoreDataInput) => Promise<ServerResponse<PosStoreData>>
const getPosStoreDataAction = mock((input: StoreDataInput) => storeDataImpl(input))

mock.module('@/features/sales/actions/get-pos-startup.action', () => ({ getPosStartupAction }))
mock.module('@/features/sales/actions/get-pos-store-data.action', () => ({ getPosStoreDataAction }))
// `readLocalShift` lives in the shift hook, which imports this server action
mock.module('@/features/cash-registers/actions/get-my-cash-shift.action', () => ({
  getMyCashShiftAction: async () => errorResponse(),
}))
mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => USER_ID }))

async function renderProvider() {
  const { PosStartupProvider } = await import('@/features/sales/context/pos-startup-context')
  const { SelectedStoreProvider } = await import('@/features/sales/context/selected-store-context')
  const { usePosStartup } = await import('@/features/sales/hooks/use-pos-startup')
  const { useSelectedStore } = await import('@/features/sales/hooks/use-selected-store')

  const wrapper = ({ children }: { children: ReactNode }) => (
    <SelectedStoreProvider>
      <PosStartupProvider>{children}</PosStartupProvider>
    </SelectedStoreProvider>
  )
  return renderHook(() => {
    renderCount++
    return { startup: usePosStartup(), store: useSelectedStore() }
  }, { wrapper })
}
let renderCount = 0

/** The person picks a store (what `pos:requestStoreChange` ends up doing in the page). */
function choose(view: Awaited<ReturnType<typeof renderProvider>>, store: PosStore) {
  act(() => { view.result.current.store.setSelectedStore(store) })
}

beforeEach(() => {
  window.localStorage.clear()
  getPosStartupAction.mockClear()
  getPosStoreDataAction.mockClear()
  startupImpl = async () => okResponse(makeStartup([STORE_A, STORE_B, STORE_C], STORE_A.id))
  storeDataImpl = async ({ storeId }) => okResponse(makeStoreData(storeId, { nextSaleNumber: storeId === STORE_B.id ? 20 : 7 }))
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

describe('PosStartupProvider: startup', () => {
  it('asks once, and the stores, the chosen store and its data arrive together', async () => {
    const view = await renderProvider()
    expect(view.result.current.startup.startup).toBe('loading')
    expect(view.result.current.store.isLoadingStore).toBe(true)

    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))
    const { startup, store } = view.result.current

    expect(getPosStartupAction).toHaveBeenCalledTimes(1)
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
    expect(startup.stores.map((s) => s.id)).toEqual(['store-a', 'store-b', 'store-c'])
    expect(startup.ownerId).toBe(USER_ID)
    // The selected store and its data are in the same render: nothing is "loading" in between
    expect(store.selectedStore?.id).toBe('store-a')
    expect(store.isLoadingStore).toBe(false)
    expect(startup.storeData?.storeId).toBe('store-a')
    expect(startup.storeData?.status).toBe('ready')
    expect(startup.storeData?.branches.map((b) => b.id)).toEqual(['main', 'north'])
    expect(startup.storeData?.branchesStatus).toBe('ready')
    expect(startup.storeData?.nextSaleNumber).toBe(7)
    expect(startup.storeData?.checkoutSettings?.storeId).toBe('store-a')
  })

  it('sends the remembered store and the device shift reference of that store', async () => {
    window.localStorage.setItem(STORE_KEY, STORE_B.id)
    window.localStorage.setItem(
      `pos:cashShift:${USER_ID}:${STORE_B.id}`,
      JSON.stringify({
        savedAt: 1,
        data: { ...makeShiftResult(), shift: { ...OPEN_SHIFT, clientReferenceId: 'ref-local-1' } },
      }),
    )
    startupImpl = async () => okResponse(makeStartup([STORE_A, STORE_B], STORE_B.id, { askedReference: 'ref-local-1' }))
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))

    expect(getPosStartupAction).toHaveBeenCalledWith({ rememberedStoreId: STORE_B.id, localShiftReference: 'ref-local-1' })
    expect(view.result.current.store.selectedStore?.id).toBe('store-b')
    expect(view.result.current.startup.storeData?.shiftSeed.askedReference).toBe('ref-local-1')
  })

  it('without anything remembered sends nulls', async () => {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))
    expect(getPosStartupAction).toHaveBeenCalledWith({ rememberedStoreId: null, localShiftReference: null })
  })

  it('a failed part does not take down the others', async () => {
    startupImpl = async () =>
      okResponse(makeStartup([STORE_A], STORE_A.id, { branches: null, shift: null, checkoutSettings: null, nextSaleNumber: 3 }))
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))
    const data = view.result.current.startup.storeData

    expect(data?.status).toBe('ready')
    expect(data?.branches).toEqual([])
    expect(data?.branchesStatus).toBe('error')
    expect(data?.checkoutSettings).toBeNull()
    expect(data?.nextSaleNumber).toBe(3)
    expect(data?.shiftSeed).toEqual({ result: null, askedReference: null })
  })

  it('a user without stores: ready, no store, no data, loading finished', async () => {
    startupImpl = async () => okResponse(makeStartup([], null))
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('ready'))

    expect(view.result.current.startup.stores).toEqual([])
    expect(view.result.current.startup.storeData).toBeNull()
    expect(view.result.current.store.selectedStore).toBeNull()
    expect(view.result.current.store.isLoadingStore).toBe(false)
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
  })

  it('a startup that rejects (no network) with nothing saved: "empty", no stores, no store chosen, no unhandled rejection', async () => {
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => { unhandled.push(reason) }
    process.on('unhandledRejection', onUnhandled)
    try {
      startupImpl = async () => { throw new Error('Failed to fetch') }
      const view = await renderProvider()
      await waitFor(() => expect(view.result.current.startup.startup).toBe('empty'))

      expect(view.result.current.startup.stores).toEqual([])
      expect(view.result.current.startup.storeData).toBeNull()
      expect(view.result.current.store.selectedStore).toBeNull()
      expect(view.result.current.store.isLoadingStore).toBe(false)
      await new Promise((resolve) => setTimeout(resolve, 10))
      expect(unhandled).toEqual([])
    } finally {
      process.off('unhandledRejection', onUnhandled)
    }
  })

  it('a startup answered with an error: "error" as well', async () => {
    startupImpl = async () => errorResponse()
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.startup).toBe('error'))
    expect(view.result.current.store.selectedStore).toBeNull()
  })
})

describe('PosStartupProvider: what is remembered (6.1 step 5)', () => {
  it('a startup that skips to another store (the remembered one is disabled) does NOT overwrite the remembered store', async () => {
    window.localStorage.setItem(STORE_KEY, STORE_A.id)
    startupImpl = async () => okResponse(makeStartup([STORE_B, STORE_C], STORE_B.id))
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.store.selectedStore?.id).toBe('store-b'))
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)) })

    expect(window.localStorage.getItem(STORE_KEY)).toBe(STORE_A.id)
    // The startup brought its data: no second request for the store it assigned
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
  })

  it('a startup with nothing remembered that uses the first store saves nothing', async () => {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.store.selectedStore?.id).toBe('store-a'))
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)) })

    expect(window.localStorage.getItem(STORE_KEY)).toBeNull()
  })

  it('a startup with `dataError` (no store gave access) does NOT remember the candidate and the store is in "error"', async () => {
    window.localStorage.setItem(STORE_KEY, STORE_B.id)
    startupImpl = async () => okResponse(makeStartup([STORE_A, STORE_B], STORE_A.id, { dataError: true }))
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('error'))
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)) })

    expect(view.result.current.store.selectedStore?.id).toBe('store-a')
    expect(window.localStorage.getItem(STORE_KEY)).toBe(STORE_B.id)
    // The store is in "error", its shift seed says "failed" (the sale gate opens), and nothing is asked again
    expect(view.result.current.startup.storeData?.shiftSeed).toEqual({ result: null, askedReference: null })
    expect(view.result.current.startup.storeData?.branchesStatus).toBe('error')
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
  })

  it('the person\'s choice is remembered', async () => {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))

    choose(view, STORE_B)

    await waitFor(() => expect(window.localStorage.getItem(STORE_KEY)).toBe(STORE_B.id))
  })

  it('A -> B -> A: remembers B and then A (the return to the startup\'s store is a choice too)', async () => {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))

    choose(view, STORE_B)
    await waitFor(() => expect(window.localStorage.getItem(STORE_KEY)).toBe(STORE_B.id))
    await waitFor(() => expect(view.result.current.startup.storeData?.storeId).toBe('store-b'))
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))

    choose(view, STORE_A)
    await waitFor(() => expect(window.localStorage.getItem(STORE_KEY)).toBe(STORE_A.id))
  })

  it('choosing the store the startup already assigned remembers nothing new', async () => {
    window.localStorage.setItem(STORE_KEY, STORE_C.id)
    startupImpl = async () => okResponse(makeStartup([STORE_A, STORE_C], STORE_A.id))
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))

    choose(view, STORE_A)
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)) })

    expect(window.localStorage.getItem(STORE_KEY)).toBe(STORE_C.id)
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
  })
})

describe('PosStartupProvider: store change', () => {
  it('asks only for that store\'s data (never the stores again), with its device shift reference', async () => {
    window.localStorage.setItem(
      `pos:cashShift:${USER_ID}:${STORE_B.id}`,
      JSON.stringify({ savedAt: 1, data: { ...makeShiftResult(), shift: { ...OPEN_SHIFT, clientReferenceId: 'ref-b' } } }),
    )
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))

    choose(view, STORE_B)
    await waitFor(() => expect(view.result.current.startup.storeData?.storeId).toBe('store-b'))
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))

    expect(getPosStartupAction).toHaveBeenCalledTimes(1)
    expect(getPosStoreDataAction).toHaveBeenCalledTimes(1)
    expect(getPosStoreDataAction).toHaveBeenCalledWith({ storeId: STORE_B.id, localShiftReference: 'ref-b' })
    expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(20)
    expect(view.result.current.startup.stores.map((s) => s.id)).toEqual(['store-a', 'store-b', 'store-c'])
  })

  it('while the new store\'s data is on its way it is "loading" and empty, never the previous store\'s data', async () => {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))
    const gate = deferred<ServerResponse<PosStoreData>>()
    storeDataImpl = () => gate.promise

    choose(view, STORE_B)

    await waitFor(() => expect(view.result.current.startup.storeData?.storeId).toBe('store-b'))
    const loading = view.result.current.startup.storeData
    expect(loading?.status).toBe('loading')
    expect(loading?.branches).toEqual([])
    expect(loading?.branchesStatus).toBe('loading')
    expect(loading?.nextSaleNumber).toBeNull()
    expect(loading?.checkoutSettings).toBeNull()

    await act(async () => { gate.resolve(okResponse(makeStoreData('store-b'))) })
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))
  })

  it('a store change that rejects (no network): the store is in "error", its shift seed says "failed", the stores are kept', async () => {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))
    storeDataImpl = async () => { throw new Error('Failed to fetch') }

    choose(view, STORE_B)

    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('error'))
    const data = view.result.current.startup.storeData
    expect(data?.storeId).toBe('store-b')
    expect(data?.shiftSeed).toEqual({ result: null, askedReference: null })
    expect(view.result.current.startup.stores).toHaveLength(3)
    expect(view.result.current.startup.startup).toBe('ready')
  })

  it('a store change answered with an error (no access): "error" too', async () => {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))
    storeDataImpl = async () => errorResponse()

    choose(view, STORE_B)

    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('error'))
    expect(view.result.current.startup.storeData?.storeId).toBe('store-b')
  })
})

describe('PosStartupProvider: race A -> B -> A (the last request wins)', () => {
  async function raceTo(order: 'b-first' | 'a-first') {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))

    const gates: Record<string, ReturnType<typeof deferred<ServerResponse<PosStoreData>>>> = {}
    const callsFor: string[] = []
    storeDataImpl = ({ storeId }) => {
      callsFor.push(storeId)
      const gate = deferred<ServerResponse<PosStoreData>>()
      gates[`${storeId}#${callsFor.length}`] = gate
      return gate.promise
    }

    choose(view, STORE_B)
    await waitFor(() => expect(callsFor).toEqual(['store-b']))
    choose(view, STORE_A)
    await waitFor(() => expect(callsFor).toEqual(['store-b', 'store-a']))

    const answerB = () => gates['store-b#1'].resolve(okResponse(makeStoreData('store-b', { nextSaleNumber: 20 })))
    const answerA = () => gates['store-a#2'].resolve(okResponse(makeStoreData('store-a', { nextSaleNumber: 99 })))
    await act(async () => {
      if (order === 'b-first') { answerB(); answerA() } else { answerA(); answerB() }
    })
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)) })
    return view
  }

  it('B answers first, then A: the screen ends on A with A\'s data', async () => {
    const view = await raceTo('b-first')
    const data = view.result.current.startup.storeData
    expect(view.result.current.store.selectedStore?.id).toBe('store-a')
    expect(data?.storeId).toBe('store-a')
    expect(data?.status).toBe('ready')
    expect(data?.nextSaleNumber).toBe(99)
  })

  it('A answers first, then the stale B: B is dropped', async () => {
    const view = await raceTo('a-first')
    const data = view.result.current.startup.storeData
    expect(data?.storeId).toBe('store-a')
    expect(data?.status).toBe('ready')
    expect(data?.nextSaleNumber).toBe(99)
  })
})

describe('PosStartupProvider: reloadBranches and refreshSaleNumber', () => {
  it('refreshSaleNumber asks only for that part and keeps the rest of the state', async () => {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))
    storeDataImpl = async ({ storeId }) => okResponse({ storeId, nextSaleNumber: { ok: true, value: 8 } })

    await act(async () => { await view.result.current.startup.refreshSaleNumber() })

    expect(getPosStoreDataAction).toHaveBeenCalledTimes(1)
    expect(getPosStoreDataAction).toHaveBeenCalledWith({ storeId: STORE_A.id, sections: ['nextSaleNumber'] })
    const data = view.result.current.startup.storeData
    expect(data?.nextSaleNumber).toBe(8)
    expect(data?.status).toBe('ready')
    expect(data?.branches.map((b) => b.id)).toEqual(['main', 'north'])
    expect(data?.shiftSeed.result).not.toBeNull()
  })

  it('refreshSaleNumber that fails keeps the number it had (no exception)', async () => {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))
    storeDataImpl = async () => { throw new Error('Failed to fetch') }

    await act(async () => { await view.result.current.startup.refreshSaleNumber() })

    expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(7)
    expect(view.result.current.startup.storeData?.status).toBe('ready')
  })

  it('reloadBranches (a failed branches part, store ready) asks only for the branches and ends "ready" with the new list', async () => {
    startupImpl = async () => okResponse(makeStartup([STORE_A], STORE_A.id, { branches: null }))
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.storeData?.branchesStatus).toBe('error'))
    storeDataImpl = async ({ storeId }) =>
      okResponse({ storeId, branches: { ok: true, value: [makeBranch('only', 'Unica', true)] } })

    act(() => { view.result.current.startup.reloadBranches() })
    expect(view.result.current.startup.storeData?.branchesStatus).toBe('loading')
    await waitFor(() => expect(view.result.current.startup.storeData?.branchesStatus).toBe('ready'))

    expect(getPosStoreDataAction).toHaveBeenCalledTimes(1)
    expect(getPosStoreDataAction).toHaveBeenCalledWith({ storeId: STORE_A.id, sections: ['branches'] })
    expect(view.result.current.startup.storeData?.branches.map((b) => b.id)).toEqual(['only'])
    // The store itself did not go back to "loading": the shift seed is not re-read
    expect(view.result.current.startup.storeData?.status).toBe('ready')
  })

  it('a failed reloadBranches keeps the list it had', async () => {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))
    storeDataImpl = async ({ storeId }) => okResponse({ storeId, branches: { ok: false } })

    act(() => { view.result.current.startup.reloadBranches() })
    await waitFor(() => expect(view.result.current.startup.storeData?.branchesStatus).toBe('error'))

    expect(view.result.current.startup.storeData?.branches.map((b) => b.id)).toEqual(['main', 'north'])
    expect(view.result.current.startup.storeData?.status).toBe('ready')
  })

  it('a reload that arrives after a store change is dropped (it never writes onto the other store)', async () => {
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))
    const slow = deferred<ServerResponse<PosStoreData>>()
    storeDataImpl = () => slow.promise
    let refreshing: Promise<void> = Promise.resolve()
    act(() => { refreshing = view.result.current.startup.refreshSaleNumber() })

    storeDataImpl = async ({ storeId }) => okResponse(makeStoreData(storeId, { nextSaleNumber: 20 }))
    choose(view, STORE_B)
    await waitFor(() => expect(view.result.current.startup.storeData?.storeId).toBe('store-b'))
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))

    await act(async () => {
      slow.resolve(okResponse({ storeId: 'store-a', nextSaleNumber: { ok: true, value: 555 } }))
      await refreshing
    })

    expect(view.result.current.startup.storeData?.storeId).toBe('store-b')
    expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(20)
  })
})

describe('PosStartupProvider: refreshCheckoutData (stage 9b)', () => {
  const LIST = [{ id: 'm1', method: 'CASH', customKey: null, isEnabled: true }] as unknown as BranchPaymentMethodRow[]
  const SETTINGS_PART = { ok: true as const, value: makeCheckoutSettings('store-a', { minimumOrderAmount: 999 }) }

  async function readyView() {
    renderCount = 0
    const view = await renderProvider()
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))
    getPosStoreDataAction.mockClear()
    return view
  }
  const refresh = (view: Awaited<ReturnType<typeof renderProvider>>, input: { storeId?: string; branchId?: string; withCheckoutData: boolean }) =>
    act(async () => {
      outcome = await view.result.current.startup.refreshCheckoutData({ storeId: STORE_A.id, branchId: 'north', ...input } as never)
    })
  let outcome: Awaited<ReturnType<Awaited<ReturnType<typeof renderProvider>>['result']['current']['startup']['refreshCheckoutData']>> | undefined

  beforeEach(() => { outcome = undefined })

  it('a refresh asks once with the three sections and the branch, applies the settings and the number, returns the methods', async () => {
    const view = await readyView()
    storeDataImpl = async ({ storeId }) =>
      okResponse({ storeId, paymentMethods: { ok: true, value: LIST }, checkoutSettings: SETTINGS_PART, nextSaleNumber: { ok: true, value: 8 } })

    await refresh(view, { withCheckoutData: true })

    expect(getPosStoreDataAction).toHaveBeenCalledTimes(1)
    expect(getPosStoreDataAction).toHaveBeenCalledWith({
      storeId: STORE_A.id,
      sections: ['paymentMethods', 'checkoutSettings', 'nextSaleNumber'],
      branchId: 'north',
    })
    const data = view.result.current.startup.storeData
    expect(data?.nextSaleNumber).toBe(8)
    expect(data?.checkoutSettings?.minimumOrderAmount).toBe(999)
    expect(outcome).toEqual({ status: 'fulfilled', value: { hasError: false, message: 'success', payload: LIST } })
  })

  it('a refresh keeps the branches and the shift seed (same references), the status, and does not touch the seed\'s reference', async () => {
    const view = await readyView()
    const before = view.result.current.startup.storeData
    storeDataImpl = async ({ storeId }) =>
      okResponse({ storeId, paymentMethods: { ok: true, value: LIST }, checkoutSettings: SETTINGS_PART, nextSaleNumber: { ok: true, value: 8 } })

    await refresh(view, { withCheckoutData: true })

    const after = view.result.current.startup.storeData
    expect(after).not.toBe(before)
    expect(after?.branches).toBe(before?.branches)
    expect(after?.branchesStatus).toBe('ready')
    expect(after?.shiftSeed).toBe(before?.shiftSeed)
    expect(after?.shiftSeed.result).not.toBeNull()
    expect(after?.status).toBe('ready')
  })

  it('without withCheckoutData only the methods are asked: one section, the state is the same object and nothing re-renders', async () => {
    const view = await readyView()
    const before = view.result.current.startup
    const rendersBefore = renderCount
    storeDataImpl = async ({ storeId }) => okResponse({ storeId, paymentMethods: { ok: true, value: LIST } })

    await refresh(view, { withCheckoutData: false })

    expect(getPosStoreDataAction).toHaveBeenCalledWith({ storeId: STORE_A.id, sections: ['paymentMethods'], branchId: 'north' })
    expect(view.result.current.startup.storeData).toBe(before.storeData)
    expect(view.result.current.startup).toBe(before)
    expect(renderCount).toBe(rendersBefore)
    expect(outcome).toEqual({ status: 'fulfilled', value: { hasError: false, message: 'success', payload: LIST } })
  })

  it('a refresh with neither the settings nor the number in the answer commits nothing (same state, no re-render)', async () => {
    const view = await readyView()
    const before = view.result.current.startup
    const rendersBefore = renderCount
    storeDataImpl = async ({ storeId }) =>
      okResponse({ storeId, paymentMethods: { ok: true, value: LIST }, checkoutSettings: { ok: false }, nextSaleNumber: { ok: false } })

    await refresh(view, { withCheckoutData: true })

    expect(view.result.current.startup).toBe(before)
    expect(renderCount).toBe(rendersBefore)
    expect(outcome?.status).toBe('fulfilled')
  })

  it('a part that fails keeps the previous one: the settings fail, the number is applied (and the other way round)', async () => {
    const view = await readyView()
    const settingsBefore = view.result.current.startup.storeData?.checkoutSettings
    storeDataImpl = async ({ storeId }) =>
      okResponse({ storeId, paymentMethods: { ok: true, value: LIST }, checkoutSettings: { ok: false }, nextSaleNumber: { ok: true, value: 12 } })
    await refresh(view, { withCheckoutData: true })
    expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(12)
    expect(view.result.current.startup.storeData?.checkoutSettings).toBe(settingsBefore)

    storeDataImpl = async ({ storeId }) =>
      okResponse({ storeId, paymentMethods: { ok: true, value: LIST }, checkoutSettings: SETTINGS_PART })
    await refresh(view, { withCheckoutData: true })
    expect(view.result.current.startup.storeData?.checkoutSettings?.minimumOrderAmount).toBe(999)
    expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(12)
  })

  it('branchId travels only when it is defined', async () => {
    const view = await readyView()
    storeDataImpl = async ({ storeId }) => okResponse({ storeId, paymentMethods: { ok: true, value: LIST } })

    await refresh(view, { withCheckoutData: false, branchId: undefined })

    expect(getPosStoreDataAction).toHaveBeenCalledTimes(1)
    const sent = getPosStoreDataAction.mock.calls[0][0]
    expect('branchId' in sent).toBe(false)
    expect(sent).toEqual({ storeId: STORE_A.id, sections: ['paymentMethods'] })
  })

  it('a store that is not the one in the state: null, and nothing is asked', async () => {
    const view = await readyView()

    await refresh(view, { storeId: 'store-zzz', withCheckoutData: true })

    expect(outcome).toBeNull()
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
  })

  it('a rejection (no network): the outcome is the rejection (-> offline) and the state keeps what it had', async () => {
    const view = await readyView()
    const before = view.result.current.startup.storeData
    storeDataImpl = async () => { throw new Error('Failed to fetch') }

    await refresh(view, { withCheckoutData: true })

    expect(outcome?.status).toBe('rejected')
    expect(view.result.current.startup.storeData).toBe(before)
  })

  it('an answer with hasError, or without the methods part, or with it failed: a response with an error (-> error), the settings still apply', async () => {
    const view = await readyView()
    storeDataImpl = async () => errorResponse()
    await refresh(view, { withCheckoutData: true })
    expect(outcome).toMatchObject({ status: 'fulfilled', value: { hasError: true, payload: null } })

    storeDataImpl = async ({ storeId }) => okResponse({ storeId, nextSaleNumber: { ok: true, value: 31 } })
    await refresh(view, { withCheckoutData: true })
    expect(outcome).toMatchObject({ status: 'fulfilled', value: { hasError: true, payload: null } })
    expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(31)

    storeDataImpl = async ({ storeId }) => okResponse({ storeId, paymentMethods: { ok: false }, nextSaleNumber: { ok: true, value: 32 } })
    await refresh(view, { withCheckoutData: true })
    expect(outcome).toMatchObject({ status: 'fulfilled', value: { hasError: true, payload: null } })
    expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(32)
  })

  it('the store changed while it was in flight: the guard drops the application, the methods are returned anyway', async () => {
    const view = await readyView()
    const slow = deferred<ServerResponse<PosStoreData>>()
    storeDataImpl = () => slow.promise
    let pending: Promise<unknown> = Promise.resolve()
    act(() => {
      pending = view.result.current.startup
        .refreshCheckoutData({ storeId: STORE_A.id, branchId: 'north', withCheckoutData: true })
        .then((result) => { outcome = result })
    })
    storeDataImpl = async ({ storeId }) => okResponse(makeStoreData(storeId, { nextSaleNumber: 20 }))
    choose(view, STORE_B)
    await waitFor(() => expect(view.result.current.startup.storeData?.storeId).toBe('store-b'))
    await waitFor(() => expect(view.result.current.startup.storeData?.status).toBe('ready'))

    await act(async () => {
      slow.resolve(okResponse({ storeId: 'store-a', paymentMethods: { ok: true, value: LIST }, checkoutSettings: SETTINGS_PART, nextSaleNumber: { ok: true, value: 555 } }))
      await pending
    })

    expect(outcome).toEqual({ status: 'fulfilled', value: { hasError: false, message: 'success', payload: LIST } })
    expect(view.result.current.startup.storeData?.storeId).toBe('store-b')
    expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(20)
    expect(view.result.current.startup.storeData?.checkoutSettings?.minimumOrderAmount).not.toBe(999)
  })

  it('does not put the shift seed back to pending nor ask for the shift: the request never lists cashShift or branches', async () => {
    const view = await readyView()
    storeDataImpl = async ({ storeId }) =>
      okResponse({ storeId, paymentMethods: { ok: true, value: LIST }, checkoutSettings: SETTINGS_PART, nextSaleNumber: { ok: true, value: 8 } })

    await refresh(view, { withCheckoutData: true })

    const sections = getPosStoreDataAction.mock.calls[0][0].sections ?? []
    expect(sections).not.toContain('cashShift')
    expect(sections).not.toContain('branches')
    expect(getPosStartupAction).toHaveBeenCalledTimes(1)
    expect(view.result.current.startup.storeData?.shiftSeed).toEqual({
      result: expect.anything(),
      askedReference: null,
    })
  })

  describe('overlap with the other refreshes (only checkoutSettings and nextSaleNumber are marked)', () => {
    /** A request per call, answered when the test says; each carries its own answer. */
    function gatedStore() {
      const gates: Array<{ resolve: (value: ServerResponse<PosStoreData>) => void }> = []
      storeDataImpl = () => {
        const gate = deferred<ServerResponse<PosStoreData>>()
        gates.push(gate)
        return gate.promise
      }
      return gates
    }
    const full = (number: number, minimum: number): ServerResponse<PosStoreData> =>
      okResponse({
        storeId: STORE_A.id,
        paymentMethods: { ok: true, value: LIST },
        checkoutSettings: { ok: true, value: makeCheckoutSettings(STORE_A.id, { minimumOrderAmount: minimum }) },
        nextSaleNumber: { ok: true, value: number },
      })

    it('refreshSaleNumber launched after a refresh and answered first: the number is the later request\'s; the older refresh applies nothing, but still returns its methods', async () => {
      const view = await readyView()
      const gates = gatedStore()
      let refreshOutcome: unknown
      let pendingRefresh: Promise<unknown> = Promise.resolve()
      let pendingNumber: Promise<unknown> = Promise.resolve()
      act(() => {
        pendingRefresh = view.result.current.startup
          .refreshCheckoutData({ storeId: STORE_A.id, branchId: 'north', withCheckoutData: true })
          .then((result) => { refreshOutcome = result })
        pendingNumber = view.result.current.startup.refreshSaleNumber()
      })
      expect(gates).toHaveLength(2)

      await act(async () => {
        gates[1].resolve(okResponse({ storeId: STORE_A.id, nextSaleNumber: { ok: true, value: 9 } }))
        await pendingNumber
      })
      expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(9)

      await act(async () => {
        gates[0].resolve(full(8, 777))
        await pendingRefresh
      })

      // The older refresh arrived late: its number (8) never replaces the newer 9, and its methods come back
      expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(9)
      expect(refreshOutcome).toEqual({ status: 'fulfilled', value: { hasError: false, message: 'success', payload: LIST } })
    })

    it('refreshSaleNumber launched BEFORE the refresh: the refresh wins and the older number request is dropped', async () => {
      const view = await readyView()
      const gates = gatedStore()
      let pendingRefresh: Promise<unknown> = Promise.resolve()
      let pendingNumber: Promise<unknown> = Promise.resolve()
      act(() => {
        pendingNumber = view.result.current.startup.refreshSaleNumber()
        pendingRefresh = view.result.current.startup.refreshCheckoutData({ storeId: STORE_A.id, branchId: 'north', withCheckoutData: true })
      })

      await act(async () => {
        gates[1].resolve(full(8, 777))
        await pendingRefresh
      })
      await act(async () => {
        gates[0].resolve(okResponse({ storeId: STORE_A.id, nextSaleNumber: { ok: true, value: 5 } }))
        await pendingNumber
      })

      expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(8)
      expect(view.result.current.startup.storeData?.checkoutSettings?.minimumOrderAmount).toBe(777)
    })

    it('a methods-only request in flight does not make a fuller refresh drop its settings and number (either order)', async () => {
      const view = await readyView()
      const gates = gatedStore()
      let pendingFull: Promise<unknown> = Promise.resolve()
      let pendingMethods: Promise<unknown> = Promise.resolve()
      act(() => {
        pendingFull = view.result.current.startup.refreshCheckoutData({ storeId: STORE_A.id, branchId: 'north', withCheckoutData: true })
        pendingMethods = view.result.current.startup.refreshCheckoutData({ storeId: STORE_A.id, branchId: 'north', withCheckoutData: false })
      })

      await act(async () => {
        gates[1].resolve(okResponse({ storeId: STORE_A.id, paymentMethods: { ok: true, value: LIST } }))
        await pendingMethods
      })
      await act(async () => {
        gates[0].resolve(full(8, 777))
        await pendingFull
      })

      expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(8)
      expect(view.result.current.startup.storeData?.checkoutSettings?.minimumOrderAmount).toBe(777)
    })

    it('a branches reload in flight does not make a refresh drop its settings and number', async () => {
      const view = await readyView()
      const gates = gatedStore()
      let pendingRefresh: Promise<unknown> = Promise.resolve()
      act(() => {
        view.result.current.startup.reloadBranches()
        pendingRefresh = view.result.current.startup.refreshCheckoutData({ storeId: STORE_A.id, branchId: 'north', withCheckoutData: true })
      })

      await act(async () => {
        gates[1].resolve(full(8, 777))
        await pendingRefresh
      })

      expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(8)
      await act(async () => { gates[0].resolve(okResponse({ storeId: STORE_A.id, branches: { ok: true, value: [makeBranch('only', 'Unica', true)] } })) })
      await waitFor(() => expect(view.result.current.startup.storeData?.branchesStatus).toBe('ready'))
      expect(view.result.current.startup.storeData?.branches.map((b) => b.id)).toEqual(['only'])
      // The settings and the number of the refresh were kept by the branches' answer
      expect(view.result.current.startup.storeData?.nextSaleNumber).toBe(8)
    })
  })
})
