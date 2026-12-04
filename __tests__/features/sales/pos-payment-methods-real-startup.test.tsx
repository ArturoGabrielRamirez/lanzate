/**
 * Payment methods provider on the REAL startup provider (fast-load stage 9b, spec 4.7 and 8.1)
 *
 * The real `SelectedStoreProvider`, `SelectedBranchProvider`, `PosStartupProvider`,
 * `PosPaymentMethodsProvider` and the real `useDeferredReady` (the idle moment is really waited for);
 * only the two server actions and the session read are replaced. A small component stands for
 * `usePosSelectionSync` (it picks a branch of the store once its data is ready), and another reads
 * what the checkout dialog reads (`usePosCheckoutData`).
 * - the preload is ONE `getPosStoreDataAction` for the methods (the startup already brought the
 *   settings and the number), after which opening asks for nothing;
 * - without the startup's settings or number, the first request brings them too (the fallback) and
 *   the state gets them;
 * - a store change: first the store's data, only then the methods, and always with the new store's
 *   branch, never "new store : old branch";
 * - the refresh over 10 minutes is one silent request that updates the settings and the number.
 */

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout, spyOn } from 'bun:test'
import { useEffect, type ReactNode } from 'react'

import {
  errorResponse,
  makeBranch,
  makeCheckoutSettings,
  makeStartup,
  makeStore,
  makeStoreData,
  okResponse,
} from '@/__tests__/helpers/pos-startup-fixtures'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import { POS_CHECKOUT_DATA_MAX_AGE_MS } from '@/features/sales/constants/pos'
import type { PosStartup, PosStoreData } from '@/features/sales/types/pos-startup.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

setDefaultTimeout(30000)

const USER_ID = 'user-1'
const STORE_A = makeStore('store-a')
const STORE_B = makeStore('store-b')

type StoreDataInput = { storeId: string; localShiftReference?: string | null; sections?: string[]; branchId?: string }
let startupImpl: () => Promise<ServerResponse<PosStartup>>
const getPosStartupAction = mock(() => startupImpl())
let storeDataImpl: (input: StoreDataInput) => Promise<ServerResponse<PosStoreData>>
const getPosStoreDataAction = mock((input: StoreDataInput) => storeDataImpl(input))

mock.module('@/features/sales/actions/get-pos-startup.action', () => ({ getPosStartupAction }))
mock.module('@/features/sales/actions/get-pos-store-data.action', () => ({ getPosStoreDataAction }))
mock.module('@/features/cash-registers/actions/get-my-cash-shift.action', () => ({
  getMyCashShiftAction: async () => errorResponse(),
}))
mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => USER_ID }))

const listFor = (storeId: string, branchId: string) =>
  [{ id: `${storeId}:${branchId}`, method: 'CASH', customKey: null, isEnabled: true }] as unknown as BranchPaymentMethodRow[]

/** Answers like the server: the methods of the asked branch, plus the settings and the number when asked. */
function serverAnswer(input: StoreDataInput): ServerResponse<PosStoreData> {
  const sections = input.sections
  if (!sections) {
    return okResponse(makeStoreData(input.storeId, { branches: [makeBranch(`${input.storeId}-main`, 'Centro', true)], nextSaleNumber: 1 }))
  }
  const data: PosStoreData = { storeId: input.storeId }
  if (sections.includes('paymentMethods')) data.paymentMethods = { ok: true, value: listFor(input.storeId, input.branchId ?? '?') }
  if (sections.includes('checkoutSettings')) {
    data.checkoutSettings = { ok: true, value: makeCheckoutSettings(input.storeId, { minimumOrderAmount: 321 }) }
  }
  if (sections.includes('nextSaleNumber')) data.nextSaleNumber = { ok: true, value: 99 }
  return okResponse(data)
}

interface Handles {
  data: ReturnType<typeof import('@/features/sales/hooks/use-pos-checkout-data').usePosCheckoutData> | null
  methods: ReturnType<typeof import('@/features/sales/hooks/use-pos-payment-methods').usePosPaymentMethods> | null
  setStore: ((store: typeof STORE_A) => void) | null
  branchId: string | null
}
const handles: Handles = { data: null, methods: null, setStore: null, branchId: null }

async function renderAll() {
  const { PosStartupProvider } = await import('@/features/sales/context/pos-startup-context')
  const { PosPaymentMethodsProvider } = await import('@/features/sales/context/pos-payment-methods-context')
  const { SelectedStoreProvider } = await import('@/features/sales/context/selected-store-context')
  const { SelectedBranchProvider } = await import('@/features/sales/context/selected-branch-context')
  const { usePosStartup } = await import('@/features/sales/hooks/use-pos-startup')
  const { useSelectedBranch } = await import('@/features/sales/hooks/use-selected-branch')
  const { useSelectedStore } = await import('@/features/sales/hooks/use-selected-store')
  const { usePosCheckoutData } = await import('@/features/sales/hooks/use-pos-checkout-data')
  const { usePosPaymentMethods } = await import('@/features/sales/hooks/use-pos-payment-methods')

  // What `usePosSelectionSync` does for the branch: once the store's data is ready, one of its branches
  function BranchSync() {
    const { storeData } = usePosStartup()
    const { selectedBranch, setSelectedBranch } = useSelectedBranch()
    useEffect(() => {
      if (storeData?.status !== 'ready') return
      if (selectedBranch && storeData.branches.some((branch) => branch.id === selectedBranch.id)) return
      const first = storeData.branches[0]
      if (first) setSelectedBranch(first)
    }, [storeData, selectedBranch, setSelectedBranch])
    return null
  }

  const wrapper = ({ children }: { children: ReactNode }) => (
    <SelectedStoreProvider>
      <SelectedBranchProvider>
        <PosStartupProvider>
          <PosPaymentMethodsProvider>
            <BranchSync />
            {children}
          </PosPaymentMethodsProvider>
        </PosStartupProvider>
      </SelectedBranchProvider>
    </SelectedStoreProvider>
  )
  return renderHook(
    () => {
      const { selectedStore, setSelectedStore } = useSelectedStore()
      const { selectedBranch } = useSelectedBranch()
      handles.data = usePosCheckoutData(selectedStore?.id ?? '')
      handles.methods = usePosPaymentMethods()
      handles.setStore = setSelectedStore
      handles.branchId = selectedBranch?.id ?? null
      return null
    },
    { wrapper },
  )
}

const methodCalls = () => getPosStoreDataAction.mock.calls.map((c) => c[0]).filter((input) => input.sections?.includes('paymentMethods'))

let clock = 1_700_000_000_000
let nowSpy: ReturnType<typeof spyOn>
beforeEach(() => {
  window.localStorage.clear()
  clock = 1_700_000_000_000
  getPosStartupAction.mockClear()
  getPosStoreDataAction.mockClear()
  startupImpl = async () => okResponse(makeStartup([STORE_A, STORE_B], STORE_A.id, { branches: [makeBranch('main', 'Centro', true), makeBranch('north', 'Norte')], nextSaleNumber: 7 }))
  storeDataImpl = async (input) => serverAnswer(input)
  nowSpy = spyOn(Date, 'now').mockImplementation(() => clock)
})
afterEach(() => {
  cleanup()
  nowSpy.mockRestore()
  window.localStorage.clear()
})

describe('payment methods provider over the real startup', () => {
  it('the preload is one request for the methods of the till\'s branch; opening afterwards asks for nothing and the dialog reads the startup\'s settings and number', async () => {
    await renderAll()

    await waitFor(() => expect(handles.methods?.status).toBe('ready'), { timeout: 5000 })

    expect(getPosStartupAction).toHaveBeenCalledTimes(1)
    expect(getPosStoreDataAction).toHaveBeenCalledTimes(1)
    expect(getPosStoreDataAction).toHaveBeenCalledWith({ storeId: 'store-a', sections: ['paymentMethods'], branchId: 'main' })
    expect(handles.methods?.key).toBe('store-a:main')
    expect(handles.data?.branchPaymentMethods).toEqual(listFor('store-a', 'main'))
    expect(handles.data?.checkoutSettings?.storeId).toBe('store-a')
    expect(handles.data?.orderNumber).toBe(7)

    act(() => { handles.methods?.ensureFresh('open') })
    act(() => { handles.methods?.ensureFresh('open') })
    act(() => { handles.methods?.ensureFresh('intent') })
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)) })

    expect(getPosStoreDataAction).toHaveBeenCalledTimes(1)
  })

  it('the startup did not bring the settings and the number: the first request brings them with the methods (fallback) and the state gets them', async () => {
    startupImpl = async () => okResponse(makeStartup([STORE_A], STORE_A.id, { checkoutSettings: null, nextSaleNumber: null }))
    await renderAll()
    expect(handles.data?.checkoutSettings).toBeNull()
    expect(handles.data?.orderNumber).toBeNull()

    await waitFor(() => expect(handles.methods?.status).toBe('ready'), { timeout: 5000 })
    await waitFor(() => expect(handles.data?.orderNumber).toBe(99))

    expect(getPosStoreDataAction).toHaveBeenCalledTimes(1)
    expect(getPosStoreDataAction).toHaveBeenCalledWith({
      storeId: 'store-a',
      sections: ['paymentMethods', 'checkoutSettings', 'nextSaleNumber'],
      branchId: 'main',
    })
    expect(handles.data?.checkoutSettings?.minimumOrderAmount).toBe(321)
  })

  it('a store change: first the store\'s data, then the methods with the new store\'s branch; never the new store with the old branch', async () => {
    await renderAll()
    await waitFor(() => expect(handles.methods?.status).toBe('ready'), { timeout: 5000 })
    getPosStoreDataAction.mockClear()

    act(() => { handles.setStore?.(STORE_B) })
    await waitFor(() => expect(handles.methods?.key).toBe('store-b:store-b-main'), { timeout: 5000 })
    await waitFor(() => expect(handles.methods?.status).toBe('ready'), { timeout: 5000 })

    const inputs = getPosStoreDataAction.mock.calls.map((c) => c[0])
    // The store's own data comes first (no `sections`: the whole store), the methods after it
    expect(inputs[0]).toMatchObject({ storeId: 'store-b' })
    expect(inputs[0].sections).toBeUndefined()
    expect(methodCalls()).toEqual([{ storeId: 'store-b', sections: ['paymentMethods'], branchId: 'store-b-main' }])
    expect(inputs.some((input) => input.storeId === 'store-b' && input.branchId === 'main')).toBe(false)
    expect(handles.data?.branchPaymentMethods).toEqual(listFor('store-b', 'store-b-main'))
    // The settings the dialog reads are the new store's
    expect(handles.data?.checkoutSettings?.storeId).toBe('store-b')
  })

  it('while the new store\'s data is on its way the provider shows `loading` with no methods and asks no methods', async () => {
    await renderAll()
    await waitFor(() => expect(handles.methods?.status).toBe('ready'), { timeout: 5000 })
    getPosStoreDataAction.mockClear()
    let release!: (value: ServerResponse<PosStoreData>) => void
    storeDataImpl = (input) => (input.sections ? Promise.resolve(serverAnswer(input)) : new Promise((resolve) => { release = resolve }))

    act(() => { handles.setStore?.(STORE_B) })
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 400)) })

    expect(handles.methods?.status).toBe('loading')
    expect(handles.methods?.methods).toBeNull()
    expect(handles.data?.checkoutSettings).toBeNull()
    expect(methodCalls()).toHaveLength(0)
    act(() => { handles.methods?.ensureFresh('open') })
    expect(methodCalls()).toHaveLength(0)

    await act(async () => { release(serverAnswer({ storeId: 'store-b' })) })
    await waitFor(() => expect(handles.methods?.status).toBe('ready'), { timeout: 5000 })
    expect(methodCalls().map((c) => `${c.storeId}:${c.branchId}`)).toEqual(['store-b:store-b-main'])
  })

  it('a refresh over 10 minutes is one silent request that also updates the settings and the number', async () => {
    await renderAll()
    await waitFor(() => expect(handles.methods?.status).toBe('ready'), { timeout: 5000 })
    getPosStoreDataAction.mockClear()
    clock += POS_CHECKOUT_DATA_MAX_AGE_MS + 1
    const statuses: string[] = []
    const watcher = setInterval(() => statuses.push(handles.methods?.status ?? ''), 1)

    act(() => { handles.methods?.ensureFresh('open') })
    await waitFor(() => expect(handles.data?.orderNumber).toBe(99))
    clearInterval(watcher)

    expect(getPosStoreDataAction).toHaveBeenCalledTimes(1)
    expect(getPosStoreDataAction).toHaveBeenCalledWith({
      storeId: 'store-a',
      sections: ['paymentMethods', 'checkoutSettings', 'nextSaleNumber'],
      branchId: 'main',
    })
    expect(handles.data?.checkoutSettings?.minimumOrderAmount).toBe(321)
    expect(handles.methods?.status).toBe('ready')
    expect(statuses).not.toContain('loading')
  })

  it('no network at the preload: `offline`; opening retries and, with the network back, recovers to `ready` without the notice', async () => {
    storeDataImpl = async () => { throw new Error('Failed to fetch') }
    await renderAll()
    await waitFor(() => expect(handles.methods?.status).toBe('offline'), { timeout: 5000 })
    expect(handles.data?.branchPaymentMethods).toBeNull()
    storeDataImpl = async (input) => serverAnswer(input)

    act(() => { handles.methods?.ensureFresh('open') })

    await waitFor(() => expect(handles.methods?.status).toBe('ready'))
    expect(handles.data?.branchPaymentMethods).toEqual(listFor('store-a', 'main'))
  })
})
