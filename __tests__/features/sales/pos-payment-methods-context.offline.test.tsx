/**
 * PosPaymentMethodsProvider with the list saved on the device (offline stage 4, spec 4.6)
 *
 * Same fixture as `pos-payment-methods-context.test.tsx` (the REAL provider; what it reads from outside is moved by
 * the test), plus the startup's `setMethodsSavedAt`, which is how the provider says what it REALLY published.
 *
 * - a list that came from the device (`fromSavedAt`) is published `ready` with `loadedAt: 0` (already stale) and the
 *   strip is told its date; a list from the server, an error or an offline state tells `null`;
 * - a silent refresh that only finds the saved copy while a good list is on screen is dropped: nothing is published and
 *   the strip is not told anything (the old finding 1: a stuck strip);
 * - the network comes back while the list on screen is the saved one: ONE silent request for the real list, which turns
 *   the strip off; with a server list (or an `offline` / `error` state) the event asks for nothing.
 */

import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'


import { makeCheckoutSettings } from '@/__tests__/helpers/pos-startup-fixtures'
import { POS_CHECKOUT_DATA_MAX_AGE_MS } from '@/features/sales/constants/pos'
import type { PosPaymentMethodsContextValue } from '@/features/sales/types/pos-payment-methods.types'
import type { PosStoreDataState, RefreshCheckoutDataInput } from '@/features/sales/types/pos-startup.types'
import type { PosMethodsLoadOutcome } from '@/features/sales/utils/resolve-pos-methods-load'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

import type { ReactNode } from 'react'

interface Fixture {
  store: { id: string } | null
  branch: { id: string } | null
  storeData: PosStoreDataState | null
  idle: boolean
}
const ctl: Fixture = { store: null, branch: null, storeData: null, idle: true }

let impl: (input: RefreshCheckoutDataInput) => Promise<PosMethodsLoadOutcome | null>
const refreshCheckoutData = mock((input: RefreshCheckoutDataInput) => impl(input))
const setMethodsSavedAt = mock((_storeId: string, _savedAt: string | null) => {})

mock.module('@/features/sales/hooks/use-selected-store', () => ({
  useSelectedStore: () => ({ selectedStore: ctl.store, setSelectedStore: () => {} }),
}))
mock.module('@/features/sales/hooks/use-selected-branch', () => ({
  useSelectedBranch: () => ({ selectedBranch: ctl.branch, setSelectedBranch: () => {} }),
}))
mock.module('@/features/sales/hooks/use-pos-startup', () => ({
  usePosStartup: () => ({ storeData: ctl.storeData, refreshCheckoutData, setMethodsSavedAt }),
}))
mock.module('@/features/sales/hooks/use-deferred-ready', () => ({ useDeferredReady: () => ctl.idle }))

const T0 = 1_700_000_000_000
let clock = T0
const SAVED_AT = '2026-12-05T09:00:00.000Z'

function methodsList(...names: string[]): BranchPaymentMethodRow[] {
  return names.map((method) => ({ id: method, method, customKey: null, label: null, isEnabled: true })) as unknown as BranchPaymentMethodRow[]
}
const SERVER_LIST = methodsList('CASH', 'CARD')
const SAVED_LIST = methodsList('CASH')

const fromServer = (list = SERVER_LIST): PosMethodsLoadOutcome => ({
  status: 'fulfilled',
  value: { hasError: false, message: 'success', payload: list },
})
const fromDevice = (savedAt = SAVED_AT): PosMethodsLoadOutcome => ({
  status: 'fulfilled',
  value: { hasError: false, message: '', payload: SAVED_LIST },
  fromSavedAt: savedAt,
})
const refusal: PosMethodsLoadOutcome = {
  status: 'fulfilled',
  value: { hasError: true, message: 'global.errors.unexpected', payload: null },
}
const rejected: PosMethodsLoadOutcome = { status: 'rejected', reason: new Error('Failed to fetch') }

function storeData(storeId: string): PosStoreDataState {
  return {
    storeId,
    status: 'ready',
    branches: [{ id: 'b1', name: 'b1', isMain: false, supportsDelivery: false, supportsPickup: true }],
    branchesStatus: 'ready',
    checkoutSettings: makeCheckoutSettings(storeId),
    nextSaleNumber: 7,
    shiftSeed: { result: null, askedReference: null },
  }
}

async function renderProvider() {
  const { PosPaymentMethodsProvider } = await import('@/features/sales/context/pos-payment-methods-context')
  const { usePosPaymentMethods } = await import('@/features/sales/hooks/use-pos-payment-methods')
  const wrapper = ({ children }: { children: ReactNode }) => <PosPaymentMethodsProvider>{children}</PosPaymentMethodsProvider>
  let view!: ReturnType<typeof renderHook<PosPaymentMethodsContextValue, unknown>>
  await act(async () => {
    view = renderHook(() => usePosPaymentMethods(), { wrapper })
  })
  return view
}
type View = Awaited<ReturnType<typeof renderProvider>>

const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })
const ensure = (view: View) => act(async () => { view.result.current.ensureFresh('open') })
const fireOnline = () => act(async () => { window.dispatchEvent(new Event('online')); await new Promise((resolve) => setTimeout(resolve, 0)) })

/** The page opens with `first` as the answer to the preload. */
async function openWith(first: PosMethodsLoadOutcome) {
  Object.assign(ctl, { store: { id: 'store-a' }, branch: { id: 'b1' }, storeData: storeData('store-a'), idle: true })
  impl = async () => first
  const view = await renderProvider()
  await settle()
  refreshCheckoutData.mockClear()
  return view
}

let nowSpy: ReturnType<typeof spyOn>
beforeEach(() => {
  clock = T0
  nowSpy = spyOn(Date, 'now').mockImplementation(() => clock)
  Object.assign(ctl, { store: null, branch: null, storeData: null, idle: true })
  refreshCheckoutData.mockClear()
  setMethodsSavedAt.mockClear()
})
afterEach(() => {
  cleanup()
  nowSpy.mockRestore()
})

describe('what the provider tells the startup (the strip)', () => {
  it('the saved list: published ready with loadedAt 0, and the strip is told its date', async () => {
    const view = await openWith(fromDevice())

    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(SAVED_LIST)
    expect(view.result.current.loadedAt).toBe(0)
    expect(setMethodsSavedAt).toHaveBeenLastCalledWith('store-a', SAVED_AT)
  })

  it("the server's list: loadedAt is the clock, and the strip is told `null`", async () => {
    const view = await openWith(fromServer())

    expect(view.result.current.loadedAt).toBe(T0)
    expect(setMethodsSavedAt).toHaveBeenLastCalledWith('store-a', null)
  })

  it('an answer with an error (status error) tells `null`: nothing from the device is on screen', async () => {
    const view = await openWith(refusal)

    expect(view.result.current.status).toBe('error')
    expect(setMethodsSavedAt).toHaveBeenLastCalledWith('store-a', null)
  })

  it('no response and nothing saved (status offline) tells `null`', async () => {
    const view = await openWith(rejected)

    expect(view.result.current.status).toBe('offline')
    expect(setMethodsSavedAt).toHaveBeenLastCalledWith('store-a', null)
  })
})

describe('a silent refresh that only finds the saved copy', () => {
  it('with a good server list on screen it is DROPPED: nothing is published and the strip is not told (no stuck strip)', async () => {
    const view = await openWith(fromServer())
    setMethodsSavedAt.mockClear()
    clock += POS_CHECKOUT_DATA_MAX_AGE_MS + 1
    impl = async () => fromDevice()

    await ensure(view)
    await settle()

    expect(refreshCheckoutData).toHaveBeenCalledTimes(1)
    expect(view.result.current.methods).toBe(SERVER_LIST)
    expect(view.result.current.loadedAt).toBe(T0)
    expect(setMethodsSavedAt).not.toHaveBeenCalled()
  })

  it('a silent refresh that is rejected with a good list on screen keeps it and tells nothing', async () => {
    const view = await openWith(fromServer())
    setMethodsSavedAt.mockClear()
    clock += POS_CHECKOUT_DATA_MAX_AGE_MS + 1
    impl = async () => rejected

    await ensure(view)
    await settle()

    expect(view.result.current.status).toBe('ready')
    expect(view.result.current.methods).toBe(SERVER_LIST)
    expect(setMethodsSavedAt).not.toHaveBeenCalled()
  })

  it('with the saved list already on screen, opening the checkout asks once more and a rejection keeps the saved list (strip stays)', async () => {
    const view = await openWith(fromDevice())
    setMethodsSavedAt.mockClear()
    impl = async () => rejected

    await ensure(view)
    await settle()

    expect(refreshCheckoutData).toHaveBeenCalledTimes(1)
    expect(view.result.current.methods).toBe(SAVED_LIST)
    expect(view.result.current.loadedAt).toBe(0)
    expect(setMethodsSavedAt).not.toHaveBeenCalled()
  })

  it('a blocking reload that finds only the saved list publishes it as saved', async () => {
    const view = await openWith(rejected)
    impl = async () => fromDevice()

    await act(async () => { view.result.current.reload() })
    await settle()

    expect(view.result.current.methods).toBe(SAVED_LIST)
    expect(setMethodsSavedAt).toHaveBeenLastCalledWith('store-a', SAVED_AT)
  })
})

describe('the network comes back', () => {
  it('with the saved list on screen: ONE request for the real one, the list becomes the server\'s and the strip goes', async () => {
    const view = await openWith(fromDevice())
    setMethodsSavedAt.mockClear()
    impl = async () => fromServer()

    await fireOnline()

    expect(refreshCheckoutData).toHaveBeenCalledTimes(1)
    expect(refreshCheckoutData).toHaveBeenCalledWith({ storeId: 'store-a', branchId: 'b1', withCheckoutData: true })
    expect(view.result.current.methods).toBe(SERVER_LIST)
    expect(view.result.current.loadedAt).toBe(T0)
    expect(setMethodsSavedAt).toHaveBeenLastCalledWith('store-a', null)
  })

  it('the event twice in a row while the request is in flight asks once', async () => {
    await openWith(fromDevice())
    let release!: (outcome: PosMethodsLoadOutcome) => void
    impl = () => new Promise<PosMethodsLoadOutcome>((resolve) => { release = resolve })

    await fireOnline()
    await fireOnline()
    expect(refreshCheckoutData).toHaveBeenCalledTimes(1)

    await act(async () => { release(fromServer()) })
  })

  it('if the real list does not come (no response again) the saved list stays, with no retry loop', async () => {
    const view = await openWith(fromDevice())
    setMethodsSavedAt.mockClear()
    impl = async () => rejected

    await fireOnline()
    await settle()

    expect(refreshCheckoutData).toHaveBeenCalledTimes(1)
    expect(view.result.current.methods).toBe(SAVED_LIST)
    expect(setMethodsSavedAt).not.toHaveBeenCalled()
  })

  it('with the server\'s list on screen the event asks for nothing', async () => {
    await openWith(fromServer())

    await fireOnline()

    expect(refreshCheckoutData).not.toHaveBeenCalled()
  })

  it('with the offline or error state on screen the event asks for nothing (opening the checkout is what retries)', async () => {
    await openWith(rejected)
    await fireOnline()
    expect(refreshCheckoutData).not.toHaveBeenCalled()

    cleanup()
    await openWith(refusal)
    await fireOnline()
    expect(refreshCheckoutData).not.toHaveBeenCalled()
  })

  it('an unmounted provider no longer listens', async () => {
    const view = await openWith(fromDevice())
    view.unmount()

    await fireOnline()

    expect(refreshCheckoutData).not.toHaveBeenCalled()
  })
})
