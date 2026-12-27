/**
 * POS page: changing store with and without a cart (fast-load stage 2, requirement 8, spec 6.1)
 *
 * The REAL `PosStartupProvider`, `SelectedStoreProvider`, `SelectedBranchProvider`, the real
 * `usePosSelectionSync` and the real confirm dialog; the two server actions are replaced and
 * every other child of the page is a stub (as in pos-page-content-sale-event.test.tsx). The
 * store selector stub only shows which store the screen is on and dispatches the same
 * `pos:requestStoreChange` event the real one does.
 *
 * - empty cart: the change applies at once and asks only `getPosStoreDataAction`;
 * - with a cart: the event opens the confirm dialog and nothing is asked, selected or cleared;
 *   cancelling asks nothing either; confirming asks only `getPosStoreDataAction` (never the stores
 *   again), clears the cart and remembers the person's choice;
 * - the settings the page reads (minimum amount) are the selected store's, never another's.
 */

import { act, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'
import { createContext, type ReactNode } from 'react'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import {
  deferred,
  errorResponse,
  makeStartup,
  makeStore,
  makeStoreData,
  okResponse,
} from '@/__tests__/helpers/pos-startup-fixtures'
import { render } from '@/__tests__/helpers/render-with-intl'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import type { PosStartup, PosStoreData } from '@/features/sales/types/pos-startup.types'
import type { CartItem, PosStore } from '@/features/sales/types/pos.types'
import messages from '@/messages/es.json'

setDefaultTimeout(30000)

function Null() {
  return null
}
function Pass({ children }: { children?: ReactNode }) {
  return <>{children}</>
}

const USER_ID = 'user-1'
const STORE_A = makeStore('store-a', 'Tienda A')
const STORE_B = makeStore('store-b', 'Tienda B')
const STORE_KEY = `pos:lastStore:${USER_ID}`

let startupImpl: () => Promise<ServerResponse<PosStartup>>
const getPosStartupAction = mock(() => startupImpl())
let storeDataImpl: (input: { storeId: string; sections?: string[] }) => Promise<ServerResponse<PosStoreData>>
const getPosStoreDataAction = mock((input: { storeId: string; sections?: string[] }) => storeDataImpl(input))
mock.module('@/features/sales/actions/get-pos-startup.action', () => ({ getPosStartupAction }))
mock.module('@/features/sales/actions/get-pos-store-data.action', () => ({ getPosStoreDataAction }))
mock.module('@/features/cash-registers/actions/get-my-cash-shift.action', () => ({
  getMyCashShiftAction: async () => errorResponse(),
}))
mock.module('@/features/sales/utils/get-queue-owner-id', () => ({ getQueueOwnerId: async () => USER_ID }))

// --- The cart the page holds, per test ---
let cart: CartItem[] = []
const setCartItems = mock((_update: unknown) => {})
void setCartItems
mock.module('@/features/sales/hooks/use-pos-cart', () => ({
  usePosCart: () => ({
    cartItems: cart,
    setCartItems,
    handleIncrease: () => {},
    handleDecrease: () => {},
    handleRemove: () => {},
    handleAddToCart: () => {},
  }),
}))
const cartLine = (variantId: string): CartItem =>
  ({ id: `line-${variantId}`, productId: 'p1', variantId, name: 'Yerba', price: 100, cost: 50, quantity: 1 }) as CartItem

// --- What the page hands to the stubs we read ---
const footerProps: Array<{ minimumOrderAmount: number | null }> = []
mock.module('@/features/sales/components/pos-checkout-footer', () => ({
  PosCheckoutFooter: (props: { minimumOrderAmount: number | null }) => { footerProps.push(props); return null },
}))
// Reads the screen's store through the real context and asks for a change as the real selector does
let requestStore: ((store: PosStore) => void) | null = null
mock.module('@/features/sales/components/pos-store-selector', () => ({
  PosStoreSelector: () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useSelectedStore } = require('@/features/sales/hooks/use-selected-store')
    const { selectedStore } = useSelectedStore() as { selectedStore: PosStore | null }
    requestStore = (store) => document.dispatchEvent(new CustomEvent('pos:requestStoreChange', { detail: store }))
    return <span data-testid="selected-store">{selectedStore?.id ?? 'none'}</span>
  },
}))

// --- The POS's cash shift: none ---
mock.module('@/features/cash-registers/hooks/use-pos-cash-shift', () => ({
  usePosCashShift: () => ({
    isSaleBlocked: false,
    isSaleGatePending: false,
    isOpenDialogOpen: false,
    setOpenDialogOpen: () => {},
    requestOpenDialog: () => {},
    refresh: async () => null,
    shift: null,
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
mock.module('@/features/sales/components/checkout-form/pos-checkout-form-dialog', () => ({ PosCheckoutFormDialog: Null }))
mock.module('@/features/sales/components/pos-last-orders', () => ({ PosLastOrders: Null }))
mock.module('@/features/sales/components/pos-last-orders-drawer', () => ({ PosLastOrdersDrawer: Null }))
mock.module('@/features/cash-registers/components/pos/cash-movement-dialog', () => ({ CashMovementDialog: Null }))
mock.module('@/features/cash-registers/components/pos/close-cash-shift-dialog', () => ({ CloseCashShiftDialog: Null }))
mock.module('@/features/cash-registers/components/pos/open-cash-shift-dialog', () => ({ OpenCashShiftDialog: Null }))
mock.module('@/features/cash-registers/components/pos/pos-cash-shift-bar', () => ({ PosCashShiftBar: Null }))
mock.module('@/features/cash-registers/components/pos/pos-cash-shift-panel', () => ({ PosCashShiftPanel: Null }))
mock.module('@/features/cash-registers/components/pos/pos-cash-shift-required-state', () => ({ PosCashShiftRequiredState: Null }))
mock.module('@/features/global/components/container', () =>
  mockBarrelExports('features/global/components/container/index.ts', { Container: Pass, ContainerOuter: Pass, ContainerInner: Pass }),
)
mock.module('@/features/global/components/industrial-card', () =>
  mockBarrelExports('features/global/components/industrial-card/index.ts', { IndustrialCard: Pass }),
)
mock.module('@/features/global/components/spinner/spinner', () => ({ Spinner: Null }))
mock.module('@/features/global/hooks/use-keyboard-shortcuts', () => ({ useKeyboardShortcuts: () => {} }))
// The blueprint bar holds the store selector (`tag`): render it, unlike the other page tests
mock.module('@/features/landing/components/industrial/blueprint-frame', () => ({
  BlueprintFrame: ({ tag, children }: { tag?: ReactNode; children?: ReactNode }) => <>{tag}{children}</>,
}))
mock.module('@/features/sales/actions/get-pos-stock-availability.action', () => ({
  getPosStockAvailabilityAction: async () => ({ hasError: true, message: '', payload: null }),
}))
mock.module('@/features/sales/components/checkout-form/pos-checkout-provider', () => ({
  PosCheckoutProvider: Pass,
  usePosCheckoutContext: () => ({
    isOpen: false,
    openDialog: () => {},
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
  ['pos-offline-queue-drawer', 'PosOfflineQueueDrawer'],
  ['pos-sale-number', 'PosSaleNumber'],
  ['pos-scan-fab', 'PosScanFab'],
  ['pos-search-results', 'PosSearchResults'],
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
mock.module('@/features/sales/hooks/use-pos-cart-pricing', () => ({
  usePosCartPricing: () => ({ totals: { total: 0 }, isEstimated: false, refresh: async () => null }),
}))
mock.module('@/features/sales/hooks/use-pos-product-search', () => ({
  usePosProductSearch: () => ({ query: '', setQuery: () => {}, results: [], isPending: false }),
}))
mock.module('@/features/sales/hooks/use-pos-zustand-sync', () => ({ usePosZustandSync: () => {} }))
mock.module('@/features/shadcn/hooks/use-mobile', () => ({ useIsMobile: () => false }))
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

async function renderPage() {
  const { PosPageContentBody } = await import('@/features/sales/components/pos-page-content')
  const { PosStartupProvider } = await import('@/features/sales/context/pos-startup-context')
  const { SelectedBranchProvider } = await import('@/features/sales/context/selected-branch-context')
  const { SelectedStoreProvider } = await import('@/features/sales/context/selected-store-context')
  return render(
    <SelectedStoreProvider>
      <SelectedBranchProvider>
        <PosStartupProvider>
          <PosPageContentBody />
        </PosStartupProvider>
      </SelectedBranchProvider>
    </SelectedStoreProvider>,
  )
}

async function renderReadyPage() {
  const view = await renderPage()
  await waitFor(() => expect(view.getByTestId('selected-store').textContent).toBe('store-a'))
  await waitFor(() => expect(footerProps.at(-1)?.minimumOrderAmount).toBe(5000))
  return view
}

function requestChange(store: PosStore) {
  act(() => { requestStore?.(store) })
}

const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)) })

beforeEach(() => {
  window.localStorage.clear()
  cart = []
  footerProps.length = 0
  requestStore = null
  getPosStartupAction.mockClear()
  setActiveStoreId.mockClear()
  getPosStoreDataAction.mockClear()
  setCartItems.mockClear()
  startupImpl = async () => okResponse(makeStartup([STORE_A, STORE_B], STORE_A.id, { checkoutSettings: { minimumOrderAmount: 5000 } }))
  storeDataImpl = async ({ storeId }) => okResponse(makeStoreData(storeId, { checkoutSettings: { minimumOrderAmount: 9000 } }))
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

describe('PosPageContent: store change with an empty cart', () => {
  it('applies at once, without a dialog, and asks only for the new store\'s data', async () => {
    const view = await renderReadyPage()
    expect(getPosStartupAction).toHaveBeenCalledTimes(1)

    requestChange(STORE_B)

    await waitFor(() => expect(view.getByTestId('selected-store').textContent).toBe('store-b'))
    await waitFor(() => expect(footerProps.at(-1)?.minimumOrderAmount).toBe(9000))
    expect(document.body.textContent).not.toContain(messages.store.sales.pos.storeChangeTitle)
    expect(getPosStoreDataAction).toHaveBeenCalledTimes(1)
    expect(getPosStoreDataAction.mock.calls[0][0]).toMatchObject({ storeId: STORE_B.id })
    expect(getPosStartupAction).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(window.localStorage.getItem(STORE_KEY)).toBe(STORE_B.id))
  })

  it('the settings read are the selected store\'s: while the new store loads there are none, never the old store\'s', async () => {
    await renderReadyPage()
    const gate = deferred<ServerResponse<PosStoreData>>()
    storeDataImpl = () => gate.promise

    requestChange(STORE_B)

    await waitFor(() => expect(footerProps.at(-1)?.minimumOrderAmount).toBeNull())
    await act(async () => { gate.resolve(okResponse(makeStoreData(STORE_B.id, { checkoutSettings: { minimumOrderAmount: 9000 } }))) })
    await waitFor(() => expect(footerProps.at(-1)?.minimumOrderAmount).toBe(9000))
  })
})

describe('PosPageContent: store change with products in the cart (requirement 8)', () => {
  beforeEach(() => {
    cart = [cartLine('v1'), cartLine('v2')]
  })

  it('the request opens the confirm dialog and, until it is confirmed, nothing is asked, changed or cleared', async () => {
    const view = await renderReadyPage()

    requestChange(STORE_B)

    await waitFor(() => expect(document.body.textContent).toContain(messages.store.sales.pos.storeChangeTitle))
    expect(document.body.textContent).toContain('El carrito tiene 2 productos')
    await settle()
    expect(view.getByTestId('selected-store').textContent).toBe('store-a')
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
    expect(setCartItems).not.toHaveBeenCalledWith([])
    expect(window.localStorage.getItem(STORE_KEY)).toBeNull()
  })

  it('cancelling closes the dialog, keeps the store and the cart, and asks for nothing', async () => {
    const view = await renderReadyPage()
    requestChange(STORE_B)
    await waitFor(() => expect(document.body.textContent).toContain(messages.store.sales.pos.storeChangeTitle))

    fireEvent.click(view.getByRole('button', { name: /cancel/i }))

    await waitFor(() => expect(document.body.textContent).not.toContain(messages.store.sales.pos.storeChangeTitle))
    await settle()
    expect(view.getByTestId('selected-store').textContent).toBe('store-a')
    expect(getPosStoreDataAction).not.toHaveBeenCalled()
    expect(getPosStartupAction).toHaveBeenCalledTimes(1)
    expect(setCartItems).not.toHaveBeenCalled()
    expect(window.localStorage.getItem(STORE_KEY)).toBeNull()
  })

  it('confirming changes the store, clears the cart, asks ONLY `getPosStoreDataAction` and remembers the choice', async () => {
    const view = await renderReadyPage()
    requestChange(STORE_B)
    await waitFor(() => expect(document.body.textContent).toContain(messages.store.sales.pos.storeChangeTitle))

    fireEvent.click(view.getByRole('button', { name: messages.store.sales.pos.storeChangeConfirm }))

    await waitFor(() => expect(view.getByTestId('selected-store').textContent).toBe('store-b'))
    await waitFor(() => expect(footerProps.at(-1)?.minimumOrderAmount).toBe(9000))
    expect(setCartItems).toHaveBeenCalledWith([])
    expect(getPosStoreDataAction).toHaveBeenCalledTimes(1)
    expect(getPosStoreDataAction.mock.calls[0][0]).toMatchObject({ storeId: STORE_B.id })
    expect(getPosStartupAction).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(window.localStorage.getItem(STORE_KEY)).toBe(STORE_B.id))
    await waitFor(() => expect(document.body.textContent).not.toContain(messages.store.sales.pos.storeChangeTitle))
  })

  it('a store change that fails after confirming leaves the screen on the new store without settings (no crash)', async () => {
    const view = await renderReadyPage()
    storeDataImpl = async () => { throw new Error('Failed to fetch') }
    requestChange(STORE_B)
    await waitFor(() => expect(document.body.textContent).toContain(messages.store.sales.pos.storeChangeTitle))

    fireEvent.click(view.getByRole('button', { name: messages.store.sales.pos.storeChangeConfirm }))

    await waitFor(() => expect(view.getByTestId('selected-store').textContent).toBe('store-b'))
    await waitFor(() => expect(footerProps.at(-1)?.minimumOrderAmount).toBeNull())
    expect(setCartItems).toHaveBeenCalledWith([])
  })
})

describe('PosPageContent: the selected store goes to the global queue (stage 7)', () => {
  it('tells the provider the selected store, follows a store change, and releases it (null) when the page unmounts', async () => {
    const view = await renderReadyPage()
    await waitFor(() => expect(setActiveStoreId).toHaveBeenCalledWith(STORE_A.id))

    requestChange(STORE_B)
    await waitFor(() => expect(setActiveStoreId).toHaveBeenCalledWith(STORE_B.id))

    view.unmount()

    expect(setActiveStoreId.mock.calls.at(-1)?.[0]).toBeNull()
  })
})
