/**
 * POS page: the one-letter shortcuts with any cash dialog open (cash registers
 * stage 16, tasks.md "pos-page-content"; closes the finding of HALLAZGOS.md
 * about typing in a cash dialog firing a POS shortcut)
 *
 * The REAL `useKeyboardShortcuts` (react-hotkeys-hook) and the REAL pay dialog:
 * every other child of the page is a stub (the lazy dialogs come through a synchronous stub of
 * `pos-lazy-dialogs`, so no `next/dynamic` loading state runs during the test). "Q" opens the store selector and "W"
 * the branch selector, and both `preventDefault` (the letter is never typed)
 * when the shortcuts are on. So:
 * - control: with no dialog open, "q" and "w" ARE prevented;
 * - with the cash panel, the open dialog, the close dialog, the movement dialog
 *   or the pay-supplier-payment dialog open, they are NOT (shortcuts off);
 * - typing "que" and "www" in the reason of the pay dialog, key by key as a
 *   browser does it (a prevented keydown types nothing), leaves the whole text;
 * - fast-load stage 9b: opening the checkout (shortcut "C" and the «Cobrar» button) calls
 *   `ensureFresh('open')` of the payment methods provider once, right after `openDialog`; the
 *   footer gets an `onCheckoutIntent` that calls `ensureFresh('intent')`.
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'
import { createContext, type ReactNode } from 'react'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import { render } from '@/__tests__/helpers/render-with-intl'
import type { CashShiftPendingSupplierPaymentRow } from '@/features/cash-registers/types/cash-registers.types'
import type { CartItem } from '@/features/sales/types/pos.types'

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
mock.module('sonner', () => ({
  toast: {
    error: () => {},
    success: () => {},
    warning: () => {},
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
mock.module('@/features/sales/actions/get-pos-stock-availability.action', () => ({
  getPosStockAvailabilityAction: async () => ({ hasError: true, message: '', payload: null }),
}))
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
// The footer stub keeps the props the page hands it (the «Cobrar» button and its intent)
let footerProps: { onCheckout: () => void; onCheckoutIntent?: () => void } | null = null
mock.module('@/features/sales/components/pos-checkout-footer', () => ({
  PosCheckoutFooter: (props: { onCheckout: () => void; onCheckoutIntent?: () => void }) => {
    footerProps = props
    return null
  },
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
mock.module('@/features/sales/hooks/use-pos-cart', () => ({
  usePosCart: () => ({
    cartItems,
    setCartItems: () => {},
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
mock.module('@/features/sales/hooks/use-pos-startup', () => ({
  usePosStartup: () => ({
    startup: 'ready',
    stores: [],
    ownerId: 'user-1',
    storeData: null,
    reloadBranches: () => {},
    refreshSaleNumber: async () => {},
    refreshCheckoutData: async () => null,
  }),
}))
// Which branch the POS sells from is decided by this hook; it has its own test (use-pos-selection-sync.test.tsx)
mock.module('@/features/sales/hooks/use-pos-selection-sync', () => ({ usePosSelectionSync: () => {} }))

const PAYMENT: CashShiftPendingSupplierPaymentRow = {
  id: 'payment-1',
  supplierName: 'Arcor',
  assignedAmount: 90000,
  note: null,
  createdAt: new Date('2026-11-17T12:00:00Z'),
}

async function renderPage() {
  const { PosPageContentBody } = await import('@/features/sales/components/pos-page-content')
  return render(<PosPageContentBody />)
}

/** Presses a key as a browser would: true when nobody called `preventDefault` (the letter gets typed). */
function press(target: Element, letter: string): boolean {
  return fireEvent.keyDown(target, { key: letter, code: letter === ' ' ? 'Space' : `Key${letter.toUpperCase()}` })
}

/** Types text into a field key by key; a prevented keydown types nothing. */
function type(field: HTMLTextAreaElement, text: string) {
  for (const letter of text) {
    if (press(field, letter)) fireEvent.change(field, { target: { value: field.value + letter } })
  }
}

beforeEach(() => {
  dialogsState = CLOSED_DIALOGS
  isOpenDialogOpen = false
  closePaySupplierPaymentDialog.mockClear()
  refreshCashShift.mockClear()
  paySupplierPaymentAction.mockClear()
  ensureFresh.mockClear()
  checkoutCalls.length = 0
  cartItems = []
  footerProps = null
})

afterEach(cleanup)

describe('PosPageContent: the one-letter shortcuts', () => {
  it('control: with no cash dialog open, "q" and "w" are shortcuts (the keydown is prevented)', async () => {
    await renderPage()

    expect(press(document.body, 'q')).toBe(false)
    expect(press(document.body, 'w')).toBe(false)
  })

  const OPEN_CASES: Array<[string, () => void]> = [
    ['the shift panel', () => { dialogsState = { ...CLOSED_DIALOGS, isPanelOpen: true } }],
    ['the open-shift dialog', () => { isOpenDialogOpen = true }],
    ['the close-shift dialog', () => { dialogsState = { ...CLOSED_DIALOGS, isCloseDialogOpen: true } }],
    ['the income / expense dialog', () => { dialogsState = { ...CLOSED_DIALOGS, movementDialogType: 'EXPENSE' } }],
    ['the pay-supplier-payment dialog', () => { dialogsState = { ...CLOSED_DIALOGS, supplierPaymentToPay: PAYMENT } }],
  ]

  for (const [name, open] of OPEN_CASES) {
    it(`with ${name} open the shortcuts are off: "q" and "w" are typed, not intercepted`, async () => {
      open()
      await renderPage()

      expect(press(document.body, 'q')).toBe(true)
      expect(press(document.body, 'w')).toBe(true)
    })
  }
})

describe('PosPageContent: the pay-supplier-payment dialog', () => {
  it('is mounted only while a payment is to be paid', async () => {
    const closed = await renderPage()
    expect(closed.queryByLabelText(/^Cuánto pagaste/)).toBeNull()
    cleanup()

    dialogsState = { ...CLOSED_DIALOGS, supplierPaymentToPay: PAYMENT }
    const open = await renderPage()
    await waitFor(() => expect(open.getByLabelText(/^Cuánto pagaste/)).toBeTruthy())
    expect(open.getByText('Pagar a Arcor')).toBeTruthy()
  })

  it('typing "que" and "www" in the reason leaves the whole text (no shortcut eats a letter)', async () => {
    dialogsState = { ...CLOSED_DIALOGS, supplierPaymentToPay: PAYMENT }
    const view = await renderPage()
    const reason = await waitFor(() => view.getByLabelText(/^Motivo/) as HTMLTextAreaElement)

    type(reason, 'que')
    expect(reason.value).toBe('que')
    type(reason, ' www')
    expect(reason.value).toBe('que www')

    // The same text goes through to the action untouched
    fireEvent.click(view.getByRole('button', { name: 'Pagar' }))
    await waitFor(() => expect(paySupplierPaymentAction).toHaveBeenCalledTimes(1))
    expect(paySupplierPaymentAction.mock.calls[0][0]).toMatchObject({ supplierPaymentId: 'payment-1', reason: 'que www' })
  })

  it('control: the same typing WITHOUT any dialog open loses the "q" and the "w" (the keydown is prevented)', async () => {
    await renderPage()
    const outside = document.createElement('textarea')
    document.body.appendChild(outside)

    type(outside, 'que www')

    expect(outside.value).toBe('ue ')
    outside.remove()
  })

  it('paying clears the payment to pay (closes the dialog) and reloads the shift', async () => {
    dialogsState = { ...CLOSED_DIALOGS, supplierPaymentToPay: PAYMENT }
    const view = await renderPage()
    await waitFor(() => view.getByLabelText(/^Cuánto pagaste/))

    fireEvent.click(view.getByRole('button', { name: 'Pagar' }))

    await waitFor(() => expect(closePaySupplierPaymentDialog).toHaveBeenCalled())
    expect(refreshCashShift).toHaveBeenCalled()
  })
})

describe('PosPageContent: opening the checkout asks for fresh checkout data (fast-load 9b)', () => {
  const LINE = { id: 'line-1', productId: 'p1', variantId: 'v1', name: 'Yerba', price: 100, cost: 50, quantity: 1 } as CartItem

  it('the shortcut "C" opens the checkout and calls ensureFresh(\'open\') once, after openDialog', async () => {
    cartItems = [LINE]
    await renderPage()

    press(document.body, 'c')

    await waitFor(() => expect(ensureFresh).toHaveBeenCalledTimes(1))
    expect(checkoutCalls).toEqual(['openDialog', 'ensureFresh:open'])
  })

  it('the «Cobrar» button (onCheckout of the footer) does the same: openDialog, then ensureFresh(\'open\') once', async () => {
    cartItems = [LINE]
    await renderPage()

    footerProps?.onCheckout()

    expect(ensureFresh).toHaveBeenCalledTimes(1)
    expect(checkoutCalls).toEqual(['openDialog', 'ensureFresh:open'])
  })

  it('with an empty cart neither the shortcut nor the button opens anything or asks anything', async () => {
    await renderPage()

    press(document.body, 'c')
    footerProps?.onCheckout()

    expect(checkoutCalls).toEqual([])
    expect(ensureFresh).not.toHaveBeenCalled()
  })

  it('the footer gets onCheckoutIntent, and it calls ensureFresh(\'intent\') (not \'open\', and it opens nothing)', async () => {
    cartItems = [LINE]
    await renderPage()

    expect(typeof footerProps?.onCheckoutIntent).toBe('function')
    footerProps?.onCheckoutIntent?.()

    expect(ensureFresh).toHaveBeenCalledTimes(1)
    expect(ensureFresh).toHaveBeenCalledWith('intent')
    expect(checkoutCalls).toEqual(['ensureFresh:intent'])
  })
})
