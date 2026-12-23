/**
 * usePosCheckoutData (fast-load stage 9b, spec 4.7)
 *
 * What the checkout dialog reads: the settings and the sale number of the startup's store data (only
 * that store's), and the methods, their status and `reload` of the methods provider. Read only: no
 * request of any kind (the provider's `ensureFresh` / `reload` and the startup's refreshes are
 * counted and never called by the hook).
 */

import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { makeCheckoutSettings } from '@/__tests__/helpers/pos-startup-fixtures'
import type { PosPaymentMethodsContextValue } from '@/features/sales/types/pos-payment-methods.types'
import type { PosStoreDataState } from '@/features/sales/types/pos-startup.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

const METHODS = [{ id: 'm1', method: 'CASH', customKey: null, isEnabled: true }] as unknown as BranchPaymentMethodRow[]

const ensureFresh = mock(() => {})
const reload = mock(() => {})
const refreshCheckoutData = mock(async () => null)
const refreshSaleNumber = mock(async () => {})
const reloadBranches = mock(() => {})

let storeData: PosStoreDataState | null
let savedAt: string | null = null
let methodsState: Pick<PosPaymentMethodsContextValue, 'key' | 'status' | 'methods' | 'loadedAt'>

mock.module('@/features/sales/hooks/use-pos-payment-methods', () => ({
  usePosPaymentMethods: () => ({ ...methodsState, ensureFresh, reload }),
}))
mock.module('@/features/sales/hooks/use-pos-startup', () => ({
  usePosStartup: () => ({ startup: 'ready', stores: [], ownerId: 'u', storeData, savedAt, reloadBranches, refreshSaleNumber, refreshCheckoutData }),
}))

function data(storeId: string, patch: Partial<PosStoreDataState> = {}): PosStoreDataState {
  return {
    storeId,
    status: 'ready',
    branches: [],
    branchesStatus: 'ready',
    checkoutSettings: makeCheckoutSettings(storeId, { minimumOrderAmount: 500 }),
    nextSaleNumber: 41,
    shiftSeed: { result: null, askedReference: null },
    ...patch,
  }
}

async function renderData(storeId: string) {
  const { usePosCheckoutData } = await import('@/features/sales/hooks/use-pos-checkout-data')
  return renderHook(() => usePosCheckoutData(storeId))
}

beforeEach(() => {
  storeData = data('store-a')
  savedAt = null
  methodsState = { key: 'store-a:b1', status: 'ready', methods: METHODS, loadedAt: 1 }
  for (const fn of [ensureFresh, reload, refreshCheckoutData, refreshSaleNumber, reloadBranches]) fn.mockClear()
})
afterEach(cleanup)

describe('usePosCheckoutData', () => {
  it('reads the settings and the sale number of the startup, and the methods and status of the provider', async () => {
    const { result } = await renderData('store-a')

    expect(result.current.checkoutSettings?.minimumOrderAmount).toBe(500)
    expect(result.current.orderNumber).toBe(41)
    expect(result.current.branchPaymentMethods).toBe(METHODS)
    expect(result.current.methodsStatus).toBe('ready')
  })

  it('reloadMethods is the provider\'s reload (and calling it is the only thing that asks)', async () => {
    const { result } = await renderData('store-a')

    result.current.reloadMethods()

    expect(reload).toHaveBeenCalledTimes(1)
    expect(ensureFresh).not.toHaveBeenCalled()
    expect(refreshCheckoutData).not.toHaveBeenCalled()
  })

  it('read only: rendering, re-rendering and unmounting ask for nothing', async () => {
    const view = await renderData('store-a')
    view.rerender()
    view.rerender()
    view.unmount()

    expect(reload).not.toHaveBeenCalled()
    expect(ensureFresh).not.toHaveBeenCalled()
    expect(refreshCheckoutData).not.toHaveBeenCalled()
    expect(refreshSaleNumber).not.toHaveBeenCalled()
    expect(reloadBranches).not.toHaveBeenCalled()
  })

  it('the data of another store is never read: settings and number are null', async () => {
    storeData = data('store-b')

    const { result } = await renderData('store-a')

    expect(result.current.checkoutSettings).toBeNull()
    expect(result.current.orderNumber).toBeNull()
  })

  it('no store data yet: settings and number are null', async () => {
    storeData = null

    const { result } = await renderData('store-a')

    expect(result.current.checkoutSettings).toBeNull()
    expect(result.current.orderNumber).toBeNull()
  })

  it('a part the startup did not bring comes as null (and a sale number of 0 is not turned into null)', async () => {
    storeData = data('store-a', { checkoutSettings: null, nextSaleNumber: 0 })

    const { result } = await renderData('store-a')

    expect(result.current.checkoutSettings).toBeNull()
    expect(result.current.orderNumber).toBe(0)
  })

  it.each(['loading', 'error', 'offline'] as const)('the provider\'s status `%s` and its (null) methods pass through', async (status) => {
    methodsState = { key: 'store-a:b1', status, methods: null, loadedAt: null }

    const { result } = await renderData('store-a')

    expect(result.current.methodsStatus).toBe(status)
    expect(result.current.branchPaymentMethods).toBeNull()
  })

  it('follows the startup: a refreshed number and settings show up on the next render', async () => {
    const view = await renderData('store-a')
    storeData = data('store-a', { nextSaleNumber: 42, checkoutSettings: makeCheckoutSettings('store-a', { minimumOrderAmount: 900 }) })

    view.rerender()

    expect(view.result.current.orderNumber).toBe(42)
    expect(view.result.current.checkoutSettings?.minimumOrderAmount).toBe(900)
  })
})

describe('usePosCheckoutData: saved data (offline stage 4)', () => {
  it('usingSavedData is false when everything comes from the server (savedAt null)', async () => {
    const { result } = await renderData('store-a')

    expect(result.current.usingSavedData).toBe(false)
  })

  it('usingSavedData is true while the startup says something on screen comes from the device', async () => {
    savedAt = '2026-12-05T09:00:00.000Z'
    const { result } = await renderData('store-a')

    expect(result.current.usingSavedData).toBe(true)
  })
})
