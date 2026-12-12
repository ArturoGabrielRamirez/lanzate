/**
 * POS page: lazy dialogs mount on demand (fast-load stage 5, spec 6.4)
 *
 * `pos-lazy-dialogs` is replaced by counting stubs and `useDeferredReady` by a switch, so the test
 * sees what the page mounts and when it asks for the preload. Every other child is a stub (as in
 * pos-page-content-sale-event.test.tsx).
 *
 * - checkout, shift panel and the two drawers are NOT mounted before their first request, mount on
 *   it, and stay mounted after it is closed (latch);
 * - the four cash dialogs stay conditional (mounted only while open);
 * - the preload fires when the grid becomes ready, not before, also below `lg`.
 */

import { act, cleanup } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'
import { createContext, useEffect, type ReactNode } from 'react'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import { render } from '@/__tests__/helpers/render-with-intl'

setDefaultTimeout(30000)

function Null() {
  return null
}
function Pass({ children }: { children?: ReactNode }) {
  return <>{children}</>
}

// --- What the page mounts, and what it asks for ---
let checkoutOpen = false
let gridReady = false
let isBelowLg = false
let openQueue: (() => void) | null = null
let viewMoreLastOrders: (() => void) | null = null
const mounted = { checkout: 0, panel: 0, lastOrders: 0, queue: 0, openShift: 0, closeShift: 0, movement: 0, pay: 0 }
const preloadPosLazyDialogs = mock(() => {})
// `mounted[key]` is how many copies are mounted right now (not how many renders happened)
const counter = (key: keyof typeof mounted) =>
  function Counted() {
    useEffect(() => {
      mounted[key] += 1
      return () => { mounted[key] -= 1 }
    }, [])
    return null
  }
const renderCounts = () => ({ ...mounted })

mock.module('@/features/sales/components/pos-lazy-dialogs', () => {
  const Checkout = counter('checkout'); const Panel = counter('panel'); const Orders = counter('lastOrders'); const Queue = counter('queue')
  const OpenShift = counter('openShift'); const CloseShift = counter('closeShift'); const Movement = counter('movement'); const Pay = counter('pay')
  return {
    PosCheckoutFormDialog: Checkout,
    PosCashShiftPanel: Panel,
    PosLastOrdersDrawer: Orders,
    PosOfflineQueueDrawer: Queue,
    OpenCashShiftDialog: OpenShift,
    CloseCashShiftDialog: CloseShift,
    CashMovementDialog: Movement,
    PaySupplierPaymentDialog: Pay,
    preloadPosLazyDialogs,
  }
})

mock.module('@/features/sales/components/pos-last-orders', () => ({
  PosLastOrders: (props: { onViewMore?: () => void }) => { viewMoreLastOrders = props.onViewMore ?? null; return null },
}))

// --- The POS's open shift ---
const NO_DIALOGS = { isPanelOpen: false, isCloseDialogOpen: false, movementDialogType: null as 'INCOME' | 'EXPENSE' | null, supplierPaymentToPay: null as { id: string } | null }
let dialogs = NO_DIALOGS
let shift: { shiftId: string } | null = null
let isOpenDialogOpen = false
mock.module('@/features/cash-registers/hooks/use-pos-cash-shift', () => ({
  usePosCashShift: () => ({
    isSaleBlocked: false,
    isSaleGatePending: false,
    isOpenDialogOpen,
    setOpenDialogOpen: () => {},
    requestOpenDialog: () => {},
    refresh: async () => null,
    shift,
  }),
}))
mock.module('@/features/cash-registers/hooks/use-pos-cash-shift-dialogs', () => ({
  usePosCashShiftDialogs: () => ({
    isPanelOpen: dialogs.isPanelOpen,
    isCloseDialogOpen: dialogs.isCloseDialogOpen,
    closeCloseDialog: () => {},
    movementDialogType: dialogs.movementDialogType,
    closeMovementDialog: () => {},
    supplierPaymentToPay: dialogs.supplierPaymentToPay,
    closePaySupplierPaymentDialog: () => {},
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
    isOpen: checkoutOpen,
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
  ['pos-sale-number', 'PosSaleNumber'],
  ['pos-scan-fab', 'PosScanFab'],
  ['pos-search-results', 'PosSearchResults'],
  ['pos-store-selector', 'PosStoreSelector'],
  ['pos-top-products', 'PosTopProducts'],
] as const) {
  mock.module(`@/features/sales/components/${path}`, () => ({ [name]: Null }))
}
mock.module('@/features/sales/components/pos-offline-queue-banner', () => ({
  PosOfflineQueueBanner: (props: { onOpen: () => void }) => { openQueue = props.onOpen; return null },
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
// Below `lg` the two widgets are hidden; the preload must run there too
mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => isBelowLg }))
// Idle moment of the grid: the test decides when it comes
mock.module('@/features/sales/hooks/use-deferred-ready', () => ({ useDeferredReady: () => gridReady }))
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


const { PosPageContentBody } = await import('@/features/sales/components/pos-page-content')
function PageBody() {
  return <PosPageContentBody />
}

/** The checkout context says closed again (what the dialog does when it closes). */
function checkoutOnClose(view: { rerender: (ui: ReactNode) => void }) {
  checkoutOpen = false
  view.rerender(<PageBody />)
}

const PAYMENT = { id: 'payment-1' }

async function renderPage() {
  return render(<PageBody />)
}

beforeEach(() => {
  checkoutOpen = false
  gridReady = false
  isBelowLg = false
  openQueue = null
  viewMoreLastOrders = null
  shift = null
  isOpenDialogOpen = false
  dialogs = NO_DIALOGS
  for (const key of Object.keys(mounted) as Array<keyof typeof mounted>) mounted[key] = 0
  preloadPosLazyDialogs.mockClear()
})

afterEach(cleanup)

describe('PosPageContent: always-mounted pieces mount on their first request', () => {
  it('before any request none of checkout, shift panel or the two drawers is mounted', async () => {
    await renderPage()

    expect(renderCounts()).toMatchObject({ checkout: 0, panel: 0, lastOrders: 0, queue: 0 })
  })

  it('checkout: mounts when it opens and stays mounted after it closes (latch)', async () => {
    const view = await renderPage()
    expect(mounted.checkout).toBe(0)

    checkoutOpen = true
    view.rerender(<PageBody />)
    expect(mounted.checkout).toBe(1)

    checkoutOnClose(view)
    // Closed and re-rendered: still mounted
    expect(mounted.checkout).toBe(1)
  })

  it('shift panel: mounts when it opens and stays mounted after it closes', async () => {
    const view = await renderPage()
    expect(mounted.panel).toBe(0)

    dialogs = { ...NO_DIALOGS, isPanelOpen: true }
    view.rerender(<PageBody />)
    expect(mounted.panel).toBe(1)

    dialogs = NO_DIALOGS
    view.rerender(<PageBody />)
    expect(mounted.panel).toBe(1)
  })

  it('last orders drawer: mounts on the widget\'s "ver más" and stays mounted', async () => {
    const view = await renderPage()
    expect(mounted.lastOrders).toBe(0)

    act(() => viewMoreLastOrders?.())
    expect(mounted.lastOrders).toBe(1)

    view.rerender(<PageBody />)
    expect(mounted.lastOrders).toBe(1)
  })

  it('offline queue drawer: mounts on the banner\'s open and stays mounted', async () => {
    const view = await renderPage()
    expect(mounted.queue).toBe(0)

    act(() => openQueue?.())
    expect(mounted.queue).toBe(1)

    view.rerender(<PageBody />)
    expect(mounted.queue).toBe(1)
  })
})

describe('PosPageContent: the four cash dialogs stay conditional', () => {
  it('none is mounted while closed', async () => {
    shift = { shiftId: 'shift-1' }
    await renderPage()

    expect(renderCounts()).toMatchObject({ openShift: 0, closeShift: 0, movement: 0, pay: 0 })
  })

  it('each mounts only while open, and unmounts when closed', async () => {
    shift = { shiftId: 'shift-1' }
    const view = await renderPage()

    const cases: Array<[keyof typeof mounted, () => void, () => void]> = [
      ['openShift', () => { isOpenDialogOpen = true }, () => { isOpenDialogOpen = false }],
      ['closeShift', () => { dialogs = { ...NO_DIALOGS, isCloseDialogOpen: true } }, () => { dialogs = NO_DIALOGS }],
      ['movement', () => { dialogs = { ...NO_DIALOGS, movementDialogType: 'INCOME' } }, () => { dialogs = NO_DIALOGS }],
      ['pay', () => { dialogs = { ...NO_DIALOGS, supplierPaymentToPay: PAYMENT } }, () => { dialogs = NO_DIALOGS }],
    ]
    for (const [key, open, close] of cases) {
      open()
      view.rerender(<PageBody />)
      expect(mounted[key]).toBe(1)

      close()
      view.rerender(<PageBody />)
      // Gone when closed, unlike the latched pieces
      expect(mounted[key]).toBe(0)
    }
  })
})

describe('PosPageContent: preload of the lazy chunks', () => {
  it('does not run while the grid is not ready', async () => {
    await renderPage()

    expect(preloadPosLazyDialogs).not.toHaveBeenCalled()
  })

  it('runs when the grid becomes ready, and not before', async () => {
    const view = await renderPage()
    view.rerender(<PageBody />)
    expect(preloadPosLazyDialogs).not.toHaveBeenCalled()

    gridReady = true
    view.rerender(<PageBody />)
    expect(preloadPosLazyDialogs).toHaveBeenCalledTimes(1)
  })

  it('runs on a small screen too (no widgets there, but selling offline needs the chunks)', async () => {
    isBelowLg = true
    gridReady = true
    await renderPage()

    expect(preloadPosLazyDialogs).toHaveBeenCalled()
  })
})
