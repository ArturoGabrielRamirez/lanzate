/**
 * POS page with the data of the device (offline stage 4, spec 4.6)
 *
 * Same stubs as `pos-page-content-shortcuts.test.tsx`; `SavedDataBanner`, `PosNoSavedDataState` and the global
 * `ListBanner` / `EmptyState` / `Button` are the real ones.
 *
 * - the cart's stock check (`getPosStockAvailabilityAction`): when it rejects (no network) nothing is marked as out of
 *   stock, no warning is shown and nothing is left unhandled; with an answer it still flags the empty ones (control);
 * - the strip "Datos guardados" shows while the startup says something comes from the device (`savedAt`), with the
 *   "actualizado hace" text, and goes when it turns `null`; when it goes the cash shift asks again (once);
 * - `startup: 'empty'`: the page shows "Todavía no hay datos guardados" instead of the grid; the retry goes through
 *   `reloadStartup`, a `false` answer shows the "retryFailed" toast, with no `reloadStartup` the page is reloaded.
 */

import { act, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'
import { createContext, type ReactNode } from 'react'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import { render } from '@/__tests__/helpers/render-with-intl'
import type { CashShiftPendingSupplierPaymentRow } from '@/features/cash-registers/types/cash-registers.types'
import type { CartItem } from '@/features/sales/types/pos.types'
import messages from '@/messages/es.json'

setDefaultTimeout(30000)

function Null() {
  return null
}
function Pass({ children }: { children?: ReactNode }) {
  return <>{children}</>
}

// --- What the cash hooks answer, per test ---
interface DialogsState {
  isPanelOpen: boolean
  isCloseDialogOpen: boolean
  movementDialogType: 'INCOME' | 'EXPENSE' | null
  supplierPaymentToPay: CashShiftPendingSupplierPaymentRow | null
}
const CLOSED_DIALOGS: DialogsState = { isPanelOpen: false, isCloseDialogOpen: false, movementDialogType: null, supplierPaymentToPay: null }
let dialogsState: DialogsState = CLOSED_DIALOGS
let isOpenDialogOpen = false
const closePaySupplierPaymentDialog = mock(() => {})
const refreshCashShift = mock(async () => null)

mock.module('@/features/cash-registers/hooks/use-pos-cash-shift', () => ({
  usePosCashShift: () => ({
    isSaleBlocked: false,
    isSaleGatePending: false,
    isOpenDialogOpen,
    setOpenDialogOpen: () => {},
    requestOpenDialog: () => {},
    refresh: refreshCashShift,
    shift: null,
  }),
}))
mock.module('@/features/cash-registers/hooks/use-pos-cash-shift-dialogs', () => ({
  usePosCashShiftDialogs: () => ({
    ...dialogsState,
    closeCloseDialog: () => {},
    closeMovementDialog: () => {},
    closePaySupplierPaymentDialog,
  }),
}))
mock.module('@/features/cash-registers/context/pos-cash-shift-context', () => ({
  PosCashShiftContext: createContext(null),
  PosCashShiftProvider: Pass,
}))

// The pay dialog is real; its action and the toasts are not
const paySupplierPaymentAction = mock(async (input: Record<string, unknown>) => {
  void input
  return { hasError: false, message: '', payload: null }
})
mock.module('@/features/cash-registers/actions/pay-supplier-payment.action', () => ({ paySupplierPaymentAction }))
const toasts: { kind: string; message: string }[] = []
mock.module('sonner', () => ({
  toast: {
    error: (message: string) => { toasts.push({ kind: 'error', message }) },
    success: () => {},
    warning: (message: string) => { toasts.push({ kind: 'warning', message }) },
    // The global Form reports the save through toast.promise
    promise: (promise: Promise<unknown>, options: { success?: (result: unknown) => unknown; error?: (error: Error) => unknown }) => {
      promise.then((result) => options.success?.(result)).catch((error) => options.error?.(error))
      return promise
    },
  },
}))
mock.module('@/features/sales/components/pos-last-orders', () => ({ PosLastOrders: Null }))
// The lazy dialogs of the page (`next/dynamic` chunks in the app) as synchronous components: only the
// pay dialog is the real one. Imported after the mocks it depends on (its action and the toasts).
const { PaySupplierPaymentDialog } = await import(
  '@/features/cash-registers/components/supplier-payments/pay-supplier-payment-dialog'
)
mock.module('@/features/sales/components/pos-lazy-dialogs', () => ({
  PosCheckoutFormDialog: Null,
  PosLastOrdersDrawer: Null,
  PosOfflineQueueDrawer: Null,
  PosCashShiftPanel: Null,
  OpenCashShiftDialog: Null,
  CloseCashShiftDialog: Null,
  CashMovementDialog: Null,
  PaySupplierPaymentDialog,
  preloadPosLazyDialogs: () => {},
}))

// --- Stubs for everything else on the page (as in pos-page-content-sale-event.test.tsx) ---
mock.module('@/features/cash-registers/components/pos/pos-cash-shift-bar', () => ({ PosCashShiftBar: Null }))
mock.module('@/features/cash-registers/components/pos/pos-cash-shift-required-state', () => ({ PosCashShiftRequiredState: Null }))
mock.module('@/features/global/components/container', () =>
  mockBarrelExports('features/global/components/container/index.ts', { Container: Pass, ContainerOuter: Pass, ContainerInner: Pass }),
)
mock.module('@/features/global/components/industrial-card', () =>
  mockBarrelExports('features/global/components/industrial-card/index.ts', { IndustrialCard: Pass }),
)
mock.module('@/features/global/components/dialog/confirm-dialog', () => ({ ConfirmDialog: Null }))
mock.module('@/features/global/components/spinner/spinner', () => ({ Spinner: Null }))
mock.module('@/features/landing/components/industrial/blueprint-frame', () => ({ BlueprintFrame: Pass }))
type StockInput = { storeId: string; branchId: string; variantIds: string[] }
let stockImpl: (input: StockInput) => Promise<unknown> = async () => { throw new Error('Failed to fetch') }
const getPosStockAvailabilityAction = mock((input: StockInput) => stockImpl(input))
mock.module('@/features/sales/actions/get-pos-stock-availability.action', () => ({ getPosStockAvailabilityAction }))
// What the checkout opening does, in order (`openDialog` and `ensureFresh` push here)
const checkoutCalls: string[] = []
const ensureFresh = mock((reason?: string) => {
  checkoutCalls.push(`ensureFresh:${reason}`)
})
mock.module('@/features/sales/hooks/use-pos-payment-methods', () => ({
  usePosPaymentMethods: () => ({ key: null, status: 'ready', methods: null, loadedAt: null, ensureFresh, reload: () => {} }),
}))
mock.module('@/features/sales/components/checkout-form/pos-checkout-provider', () => ({
  PosCheckoutProvider: Pass,
  usePosCheckoutContext: () => ({
    isOpen: false,
    openDialog: () => {
      checkoutCalls.push('openDialog')
    },
    setValues: () => {},
    values: { payments: [], fulfillmentType: 'PICKUP' },
  }),
}))
for (const [path, name] of [
  ['pos-branch-selector', 'PosBranchSelector'],
  ['pos-cart-items', 'PosCartItems'],
  ['pos-empty-state', 'PosEmptyState'],
  ['pos-header', 'PosHeader'],
  ['pos-header-indicators', 'PosHeaderIndicators'],
  ['pos-hide-bottom-nav', 'PosHideBottomNav'],
  ['pos-offline-queue-banner', 'PosOfflineQueueBanner'],
  ['pos-sale-number', 'PosSaleNumber'],
  ['pos-scan-fab', 'PosScanFab'],
  ['pos-search-results', 'PosSearchResults'],
  ['pos-store-selector', 'PosStoreSelector'],
  ['pos-top-products', 'PosTopProducts'],
] as const) {
  mock.module(`@/features/sales/components/${path}`, () => ({ [name]: Null }))
}
// The footer is not what this file tests
mock.module('@/features/sales/components/pos-checkout-footer', () => ({
  PosCheckoutFooter: Null,
}))
mock.module('@/features/sales/hooks/use-fullscreen', () => ({ useFullscreen: () => ({ isFullscreen: false, toggle: () => {} }) }))
// The queue lives in OfflineQueueProvider now; the page reads it with `usePosOfflineQueue` and hands it the store.
const setActiveStoreId = mock((_storeId: string | null) => {})
mock.module('@/features/offline/hooks/use-offline-queue', () => ({
  usePosOfflineQueue: () => ({ orders: [], waitingOtherOwner: 0, retryNow: async () => {}, removeLocal: async () => {}, setActiveStoreId }),
  useOfflineQueue: () => ({ queue: { orders: [], waitingOtherOwner: 0 }, needsLogin: false, lastSyncedAt: null, recentSynced: [], activeStoreId: null, setActiveStoreId, markNeedsLogin: () => {}, clearNeedsLogin: () => {} }),
}))
mock.module('@/features/sales/hooks/use-pos-barcode-handler', () => ({
  usePosBarcodeHandler: () => ({ isScanning: false, handleScan: () => {}, scanInputRef: { current: null } }),
}))
mock.module('@/features/sales/hooks/use-pos-branches', () => ({
  usePosBranchesState: () => ({ branches: [], status: 'ready', reload: () => {} }),
}))
let cartItems: CartItem[] = []
const setCartItems = mock((_update: unknown) => {})
mock.module('@/features/sales/hooks/use-pos-cart', () => ({
  usePosCart: () => ({
    cartItems,
    setCartItems,
    handleIncrease: () => {},
    handleDecrease: () => {},
    handleRemove: () => {},
    handleAddToCart: () => {},
  }),
}))
mock.module('@/features/sales/hooks/use-pos-cart-pricing', () => ({
  usePosCartPricing: () => ({ totals: { total: 0 }, isEstimated: false, refresh: async () => null }),
}))
mock.module('@/features/sales/hooks/use-pos-product-search', () => ({
  usePosProductSearch: () => ({ query: '', setQuery: () => {}, results: [], isPending: false }),
}))
mock.module('@/features/sales/hooks/use-pos-sale-number', () => ({
  usePosSaleNumber: () => ({ nextSaleNumber: 1, refresh: () => {} }),
}))
mock.module('@/features/sales/hooks/use-pos-zustand-sync', () => ({ usePosZustandSync: () => {} }))
mock.module('@/features/sales/hooks/use-selected-branch', () => ({
  useSelectedBranch: () => ({ selectedBranch: { id: 'branch-1' }, setSelectedBranch: () => {} }),
}))
mock.module('@/features/sales/hooks/use-selected-store', () => ({
  useSelectedStore: () => ({ selectedStore: { id: 'store-1', subdomain: 'tienda', taxRate: 0 }, setSelectedStore: () => {} }),
}))
mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => 'user-1' }))
mock.module('@/features/shadcn/hooks/use-mobile', () => ({ useIsMobile: () => false }))
// The startup (stores, branches, settings, sale number) comes from the provider; the page only reads it
interface StartupFixture {
  startup: 'ready' | 'empty'
  savedAt: string | null
  reloadStartup?: () => Promise<boolean>
}
let startupFixture: StartupFixture = { startup: 'ready', savedAt: null }
mock.module('@/features/sales/hooks/use-pos-startup', () => ({
  usePosStartup: () => ({
    stores: [],
    ownerId: 'user-1',
    storeData: null,
    reloadBranches: () => {},
    refreshSaleNumber: async () => {},
    refreshCheckoutData: async () => null,
    ...startupFixture,
  }),
}))
// Which branch the POS sells from is decided by this hook; it has its own test (use-pos-selection-sync.test.tsx)
mock.module('@/features/sales/hooks/use-pos-selection-sync', () => ({ usePosSelectionSync: () => {} }))


const retryFailedText = messages.offline.pos.retryFailed

async function renderPage() {
  const { PosPageContentBody } = await import('@/features/sales/components/pos-page-content')
  return render(<PosPageContentBody />)
}

function cartItem(variantId: string): CartItem {
  return { id: variantId, productId: `p-${variantId}`, variantId, name: variantId, price: 10, cost: 0, quantity: 1 } as CartItem
}

/** Applies the updater the page handed to `setCartItems` to the cart it knows. */
function appliedCart(): CartItem[] {
  const update = setCartItems.mock.calls.at(-1)?.[0] as ((prev: CartItem[]) => CartItem[]) | undefined
  return update ? update(cartItems) : cartItems
}

beforeEach(() => {
  dialogsState = CLOSED_DIALOGS
  isOpenDialogOpen = false
  closePaySupplierPaymentDialog.mockClear()
  refreshCashShift.mockClear()
  paySupplierPaymentAction.mockClear()
  ensureFresh.mockClear()
  setCartItems.mockClear()
  getPosStockAvailabilityAction.mockClear()
  stockImpl = async () => { throw new Error('Failed to fetch') }
  checkoutCalls.length = 0
  toasts.length = 0
  cartItems = []
  startupFixture = { startup: 'ready', savedAt: null }
})

afterEach(cleanup)

describe('PosPageContent: the cart stock check with no network', () => {
  it('the action rejects: nothing is marked as out of stock, no warning, nothing unhandled', async () => {
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => { unhandled.push(reason) }
    process.on('unhandledRejection', onUnhandled)
    try {
      cartItems = [cartItem('v1'), cartItem('v2')]
      await renderPage()
      await waitFor(() => expect(getPosStockAvailabilityAction).toHaveBeenCalledTimes(1))
      await new Promise((resolve) => setTimeout(resolve, 20))

      expect(getPosStockAvailabilityAction).toHaveBeenCalledWith({ storeId: 'store-1', branchId: 'branch-1', variantIds: ['v1', 'v2'] })
      expect(setCartItems).not.toHaveBeenCalled()
      expect(appliedCart().some((item) => item.outOfStock)).toBe(false)
      expect(toasts).toEqual([])
      expect(unhandled).toEqual([])
    } finally {
      process.off('unhandledRejection', onUnhandled)
    }
  })

  it('the action answers with an error: nothing is changed either', async () => {
    stockImpl = async () => ({ hasError: true, message: 'x', payload: null })
    cartItems = [cartItem('v1')]
    await renderPage()
    await waitFor(() => expect(getPosStockAvailabilityAction).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(setCartItems).not.toHaveBeenCalled()
  })

  it('control: with an answer the empty ones ARE flagged (the check still works with a connection)', async () => {
    stockImpl = async () => ({
      hasError: false,
      message: '',
      payload: { v1: { tracked: true, available: 0, expired: 0 }, v2: { tracked: true, available: 3, expired: 0 } },
    })
    cartItems = [cartItem('v1'), cartItem('v2')]
    await renderPage()
    await waitFor(() => expect(setCartItems).toHaveBeenCalled())

    const applied = appliedCart()
    expect(applied.find((item) => item.variantId === 'v1')?.outOfStock).toBe(true)
    expect(applied.find((item) => item.variantId === 'v2')?.outOfStock).toBe(false)
    expect(applied.find((item) => item.variantId === 'v2')?.availableStock).toBe(3)
  })

  it('an empty cart asks nothing', async () => {
    cartItems = []
    await renderPage()
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(getPosStockAvailabilityAction).not.toHaveBeenCalled()
  })
})

describe('PosPageContent: the "Datos guardados" strip', () => {
  it('shows with the saved date and the "actualizado" text while something comes from the device', async () => {
    startupFixture = { startup: 'ready', savedAt: new Date(Date.now() - 5 * 60 * 1000).toISOString() }
    const view = await renderPage()

    expect(view.getByText(messages.offline.saved.title)).toBeTruthy()
    expect(view.getByText(/^Actualizado hace/)).toBeTruthy()
  })

  it('is not there when everything comes from the server', async () => {
    const view = await renderPage()

    expect(view.queryByText(messages.offline.saved.title)).toBeNull()
  })

  it('the shift is asked again exactly once when the saved data gives way to the server\'s', async () => {
    const { PosPageContentBody } = await import('@/features/sales/components/pos-page-content')
    startupFixture = { startup: 'ready', savedAt: new Date(Date.now() - 60 * 1000).toISOString() }
    const view = render(<PosPageContentBody />)
    expect(refreshCashShift).not.toHaveBeenCalled()

    startupFixture = { startup: 'ready', savedAt: null }
    await act(async () => { view.rerender(<PosPageContentBody />) })
    await waitFor(() => expect(refreshCashShift).toHaveBeenCalledTimes(1))
    expect(view.queryByText(messages.offline.saved.title)).toBeNull()

    await act(async () => { view.rerender(<PosPageContentBody />) })
    expect(refreshCashShift).toHaveBeenCalledTimes(1)
  })

  it('never asks the shift again when nothing was ever saved', async () => {
    const { PosPageContentBody } = await import('@/features/sales/components/pos-page-content')
    const view = render(<PosPageContentBody />)
    await act(async () => { view.rerender(<PosPageContentBody />) })

    expect(refreshCashShift).not.toHaveBeenCalled()
  })
})

describe('PosPageContent: the "empty" state (no connection and nothing saved)', () => {
  it('shows the "no saved data" screen with the retry button', async () => {
    startupFixture = { startup: 'empty', savedAt: null }
    const view = await renderPage()

    expect(view.getByText(messages.offline.pos.noDataTitle)).toBeTruthy()
    expect(view.getByText(messages.offline.pos.noDataDescription)).toBeTruthy()
    expect(view.getByRole('button', { name: messages.offline.pos.retry })).toBeTruthy()
  })

  it('a ready startup does not show it', async () => {
    const view = await renderPage()

    expect(view.queryByText(messages.offline.pos.noDataTitle)).toBeNull()
  })

  it('the retry asks the startup again; with no response it shows the toast and the screen stays', async () => {
    const reloadStartup = mock(async () => false)
    startupFixture = { startup: 'empty', savedAt: null, reloadStartup }
    const view = await renderPage()

    fireEvent.click(view.getByRole('button', { name: messages.offline.pos.retry }))

    await waitFor(() => expect(toasts).toEqual([{ kind: 'error', message: retryFailedText }]))
    expect(reloadStartup).toHaveBeenCalledTimes(1)
    expect(view.getByText(messages.offline.pos.noDataTitle)).toBeTruthy()
  })

  it('the retry that gets an answer shows no toast', async () => {
    const reloadStartup = mock(async () => true)
    startupFixture = { startup: 'empty', savedAt: null, reloadStartup }
    const view = await renderPage()

    fireEvent.click(view.getByRole('button', { name: messages.offline.pos.retry }))

    await waitFor(() => expect(reloadStartup).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(toasts).toEqual([])
  })

  it('without `reloadStartup` in the context the page is reloaded (fallback) and no toast shows', async () => {
    const reload = mock(() => {})
    const original = Object.getOwnPropertyDescriptor(window.location, 'reload')
    Object.defineProperty(window.location, 'reload', { configurable: true, value: reload })
    try {
      startupFixture = { startup: 'empty', savedAt: null }
      const view = await renderPage()

      fireEvent.click(view.getByRole('button', { name: messages.offline.pos.retry }))

      await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
      expect(toasts).toEqual([])
    } finally {
      if (original) Object.defineProperty(window.location, 'reload', original)
    }
  })
})
