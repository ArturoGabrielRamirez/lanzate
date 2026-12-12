/**
 * POS page: the checkout's onSuccess and POS_SALE_COMPLETED_EVENT (cash
 * registers stage 12, R-11; hallazgo 1 of stage-12-code-review-1)
 *
 * - `onSuccess(result)` (a sale the server created): fires the event, so the
 *   "últimas ventas" widget and drawer reload.
 * - `onSuccess()` without a result (a sale queued offline, or without a server
 *   answer): no event — the offline sync fires it once the sale is uploaded,
 *   and a request without network would only fail.
 * - The POS passes its open shift id to the widget and the drawer (a reload key).
 *
 * Every child component and hook of the page is replaced by a stub: the test
 * only reads the props the page hands to the checkout dialog and the lists.
 *
 * Since fast-load stage 5 the checkout and the drawer mount on their first request (not before),
 * and come from `pos-lazy-dialogs` (replaced here by synchronous stubs): the checkout context
 * says it is open, and the "ver más" of the widget opens the drawer, before the props are read.
 */

import { act, cleanup } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'
import { createContext, type ReactNode } from 'react'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import { render } from '@/__tests__/helpers/render-with-intl'
import { POS_SALE_COMPLETED_EVENT } from '@/features/sales/constants/pos'
import type { PosOrderResult } from '@/features/sales/types'

setDefaultTimeout(30000)

function Null() {
  return null
}
function Pass({ children }: { children?: ReactNode }) {
  return <>{children}</>
}

// --- What the page hands to its children ---
let checkoutOnSuccess: ((result?: PosOrderResult) => void) | null = null
const lastOrdersProps: Array<{ cashShiftId?: string | null }> = []
let lastOrdersViewMore: (() => void) | null = null
const drawerProps: Array<{ cashShiftId?: string | null }> = []

// The lazy dialogs of the page, as synchronous stubs (the real ones are `next/dynamic` chunks)
mock.module('@/features/sales/components/pos-lazy-dialogs', () => ({
  PosCheckoutFormDialog: (props: { onSuccess: (result?: PosOrderResult) => void }) => {
    checkoutOnSuccess = props.onSuccess
    return null
  },
  PosLastOrdersDrawer: (props: { cashShiftId?: string | null }) => { drawerProps.push(props); return null },
  PosOfflineQueueDrawer: Null,
  PosCashShiftPanel: Null,
  OpenCashShiftDialog: Null,
  CloseCashShiftDialog: Null,
  CashMovementDialog: Null,
  PaySupplierPaymentDialog: Null,
  preloadPosLazyDialogs: () => {},
}))
mock.module('@/features/sales/components/pos-last-orders', () => ({
  PosLastOrders: (props: { cashShiftId?: string | null; onViewMore?: () => void }) => {
    lastOrdersProps.push(props)
    lastOrdersViewMore = props.onViewMore ?? null
    return null
  },
}))

// --- The POS's open shift ---
let shift: { shiftId: string } | null = null
mock.module('@/features/cash-registers/hooks/use-pos-cash-shift', () => ({
  usePosCashShift: () => ({
    isSaleBlocked: false,
    isSaleGatePending: false,
    isOpenDialogOpen: false,
    setOpenDialogOpen: () => {},
    requestOpenDialog: () => {},
    refresh: async () => null,
    shift,
  }),
}))
mock.module('@/features/cash-registers/hooks/use-pos-cash-shift-dialogs', () => ({
  usePosCashShiftDialogs: () => ({
    isCloseDialogOpen: false,
    closeCloseDialog: () => {},
    movementDialogType: null,
    closeMovementDialog: () => {},
  }),
}))
mock.module('@/features/cash-registers/context/pos-cash-shift-context', () => ({
  PosCashShiftContext: createContext(null),
  PosCashShiftProvider: Pass,
}))

// --- Stubs for everything else on the page ---
mock.module('@/features/cash-registers/components/pos/pos-cash-shift-bar', () => ({ PosCashShiftBar: Null }))
mock.module('@/features/cash-registers/components/pos/pos-cash-shift-required-state', () => ({ PosCashShiftRequiredState: Null }))
mock.module('@/features/global/components/button/button', () => ({ Button: Pass }))
mock.module('@/features/global/components/container', () =>
  mockBarrelExports('features/global/components/container/index.ts', { Container: Pass, ContainerOuter: Pass, ContainerInner: Pass }),
)
mock.module('@/features/global/components/industrial-card', () =>
  mockBarrelExports('features/global/components/industrial-card/index.ts', { IndustrialCard: Pass }),
)
mock.module('@/features/global/components/dialog/confirm-dialog', () => ({ ConfirmDialog: Null }))
mock.module('@/features/global/components/spinner/spinner', () => ({ Spinner: Null }))
mock.module('@/features/global/hooks/use-keyboard-shortcuts', () => ({ useKeyboardShortcuts: () => {} }))
mock.module('@/features/landing/components/industrial/blueprint-frame', () => ({ BlueprintFrame: Pass }))
mock.module('@/features/sales/actions/get-pos-stock-availability.action', () => ({
  getPosStockAvailabilityAction: async () => ({ hasError: true, message: '', payload: null }),
}))
mock.module('@/features/sales/components/checkout-form/pos-checkout-provider', () => ({
  PosCheckoutProvider: Pass,
  usePosCheckoutContext: () => ({
    // Open, so the page mounts the (lazy) checkout dialog
    isOpen: true,
    openDialog: () => {},
    setValues: () => {},
    values: { payments: [], fulfillmentType: 'PICKUP' },
  }),
}))
for (const [path, name] of [
  ['pos-branch-selector', 'PosBranchSelector'],
  ['pos-cart-items', 'PosCartItems'],
  ['pos-checkout-footer', 'PosCheckoutFooter'],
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
const setCartItems = mock(() => {})
mock.module('@/features/sales/hooks/use-pos-cart', () => ({
  usePosCart: () => ({
    cartItems: [],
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
const fetchNextSaleNumber = mock(() => {})
mock.module('@/features/sales/hooks/use-pos-sale-number', () => ({
  usePosSaleNumber: () => ({ nextSaleNumber: 1, refresh: fetchNextSaleNumber }),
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
// The checkout data (methods, settings, number) comes from its provider; the page only asks it to refresh
mock.module('@/features/sales/hooks/use-pos-payment-methods', () => ({
  usePosPaymentMethods: () => ({
    key: null,
    status: 'ready',
    methods: null,
    loadedAt: null,
    ensureFresh: (_reason?: string) => {},
    reload: () => {},
  }),
}))
// Which branch the POS sells from is decided by this hook; it has its own test (use-pos-selection-sync.test.tsx)
mock.module('@/features/sales/hooks/use-pos-selection-sync', () => ({ usePosSelectionSync: () => {} }))

let events = 0
const onEvent = () => { events += 1 }

async function renderPage() {
  const { PosPageContentBody } = await import('@/features/sales/components/pos-page-content')
  const view = render(<PosPageContentBody />)
  // The drawer mounts on its first request: the widget's "ver más"
  act(() => lastOrdersViewMore?.())
  return view
}

beforeEach(() => {
  checkoutOnSuccess = null
  lastOrdersViewMore = null
  lastOrdersProps.length = 0
  drawerProps.length = 0
  shift = null
  events = 0
  setCartItems.mockClear()
  fetchNextSaleNumber.mockClear()
  window.addEventListener(POS_SALE_COMPLETED_EVENT, onEvent)
})

afterEach(() => {
  cleanup()
  window.removeEventListener(POS_SALE_COMPLETED_EVENT, onEvent)
})

describe('PosPageContent → POS_SALE_COMPLETED_EVENT', () => {
  it('onSuccess with the server\'s result fires the event once', async () => {
    await renderPage()
    expect(checkoutOnSuccess).not.toBeNull()

    act(() => checkoutOnSuccess?.({ orderId: 'order-1' } as unknown as PosOrderResult))

    expect(events).toBe(1)
    expect(setCartItems).toHaveBeenCalledWith([])
    expect(fetchNextSaleNumber).toHaveBeenCalledTimes(1)
  })

  it('onSuccess without a result (a queued sale) does not fire the event, but still clears the cart', async () => {
    await renderPage()

    act(() => checkoutOnSuccess?.())

    expect(events).toBe(0)
    expect(setCartItems).toHaveBeenCalledWith([])
    expect(fetchNextSaleNumber).toHaveBeenCalledTimes(1)
  })

  it('passes the open shift id to the widget and the drawer', async () => {
    shift = { shiftId: 'shift-1' }
    await renderPage()

    expect(lastOrdersProps.at(-1)?.cashShiftId).toBe('shift-1')
    expect(drawerProps.at(-1)?.cashShiftId).toBe('shift-1')
  })

  it('without a shift passes null to both', async () => {
    await renderPage()

    expect(lastOrdersProps.at(-1)?.cashShiftId).toBeNull()
    expect(drawerProps.at(-1)?.cashShiftId).toBeNull()
  })
})
