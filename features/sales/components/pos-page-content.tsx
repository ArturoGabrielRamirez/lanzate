'use client'

import { Maximize2, ShoppingCart } from 'lucide-react'
import { nanoid } from 'nanoid'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { PosCashShiftBar } from '@/features/cash-registers/components/pos/pos-cash-shift-bar'
import { PosCashShiftGatePending } from '@/features/cash-registers/components/pos/pos-cash-shift-gate-pending'
import { PosCashShiftRequiredState } from '@/features/cash-registers/components/pos/pos-cash-shift-required-state'
import { PosCashShiftProvider } from '@/features/cash-registers/context/pos-cash-shift-context'
import { usePosCashShift } from '@/features/cash-registers/hooks/use-pos-cash-shift'
import { usePosCashShiftDialogs } from '@/features/cash-registers/hooks/use-pos-cash-shift-dialogs'
import type { OpenCashShiftResult } from '@/features/cash-registers/types/cash-registers.types'
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available'
import { Button } from '@/features/global/components/button/button'
import { Container } from '@/features/global/components/container'
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog'
import { IndustrialCard } from '@/features/global/components/industrial-card'
import { Spinner } from '@/features/global/components/spinner/spinner';
import { useKeyboardShortcuts } from '@/features/global/hooks/use-keyboard-shortcuts'
import { useIsMobile as useIsBelowLg } from '@/features/global/hooks/use-mobile'
import { BlueprintFrame } from '@/features/landing/components/industrial/blueprint-frame'
import { PosNoSavedDataState } from '@/features/offline/components/pos-no-saved-data-state'
import { SavedDataBanner } from '@/features/offline/components/saved-data-banner'
import { usePosOfflineQueue } from '@/features/offline/hooks/use-offline-queue'
import { getPosStockAvailabilityAction } from '@/features/sales/actions/get-pos-stock-availability.action'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { PosBranchSelector } from '@/features/sales/components/pos-branch-selector'
import { PosCartItems } from '@/features/sales/components/pos-cart-items'
import { PosCheckoutFooter } from '@/features/sales/components/pos-checkout-footer'
import { PosEmptyState } from '@/features/sales/components/pos-empty-state'
import { PosHeader } from '@/features/sales/components/pos-header'
import { PosHeaderIndicators } from '@/features/sales/components/pos-header-indicators'
import { PosHideBottomNav } from '@/features/sales/components/pos-hide-bottom-nav'
import { PosLastOrders } from '@/features/sales/components/pos-last-orders'
import {
  CashMovementDialog,
  CloseCashShiftDialog,
  OpenCashShiftDialog,
  PaySupplierPaymentDialog,
  PosCashShiftPanel,
  PosCheckoutFormDialog,
  PosLastOrdersDrawer,
  PosOfflineQueueDrawer,
  preloadPosLazyDialogs,
} from '@/features/sales/components/pos-lazy-dialogs'
import { PosOfflineQueueBanner } from '@/features/sales/components/pos-offline-queue-banner'
import { PosSaleNumber } from '@/features/sales/components/pos-sale-number'
import { PosScanFab } from '@/features/sales/components/pos-scan-fab'
import { PosSearchResults } from '@/features/sales/components/pos-search-results'
import { PosStoreSelector } from '@/features/sales/components/pos-store-selector'
import { PosTopProducts } from '@/features/sales/components/pos-top-products'
import { POS_SALE_COMPLETED_EVENT } from '@/features/sales/constants/pos'
import { useDeferredReady } from '@/features/sales/hooks/use-deferred-ready'
import { useFullscreen } from '@/features/sales/hooks/use-fullscreen'
import { useHasOpened } from '@/features/sales/hooks/use-has-opened'
import { usePosBarcodeHandler } from '@/features/sales/hooks/use-pos-barcode-handler'
import { usePosBranchesState } from '@/features/sales/hooks/use-pos-branches'
import { usePosCart } from '@/features/sales/hooks/use-pos-cart'
import { usePosCartPricing } from '@/features/sales/hooks/use-pos-cart-pricing'
import { usePosPaymentMethods } from '@/features/sales/hooks/use-pos-payment-methods'
import { usePosProductSearch } from '@/features/sales/hooks/use-pos-product-search'
import { usePosSaleNumber } from '@/features/sales/hooks/use-pos-sale-number'
import { usePosSelectionSync } from '@/features/sales/hooks/use-pos-selection-sync'
import { usePosStartup } from '@/features/sales/hooks/use-pos-startup'
import { usePosZustandSync } from '@/features/sales/hooks/use-pos-zustand-sync'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { PosStore } from '@/features/sales/types'
import type { PosCheckoutFormState } from '@/features/sales/types/checkout-form.types'
import { depositAmount, resyncOpeningPaymentRow } from '@/features/sales/utils/calculate-deposit-prefill'
import { getQueueOwnerId } from '@/features/sales/utils/get-queue-owner-id'
import { isPosVariantOutOfStock } from '@/features/sales/utils/is-pos-variant-out-of-stock'
import { rememberPosBranchId } from '@/features/sales/utils/pos-branch-memory'
import { resolveBranchFulfillmentOptions } from '@/features/sales/utils/resolve-branch-fulfillment-options'
import { resolvePosCashShiftSeed } from '@/features/sales/utils/resolve-pos-cash-shift-seed'
import { useIsMobile } from '@/features/shadcn/hooks/use-mobile'
import { cn } from '@/features/shadcn/utils/cn'
import { useRouter } from '@/i18n/navigation'

function PosPageContentInner() {

  const router = useRouter()
  const t = useTranslations('store.sales.pos')
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen()
  const isMobile = useIsMobile()
  const { selectedStore, setSelectedStore } = useSelectedStore()
  // The two widgets under the search (lg+ only) ask for their data once the POS can sell and the
  // browser is idle, so they do not queue behind the startup requests. 1024 px hook: the same
  // breakpoint as the `lg:` that hides them.
  const isBelowLg = useIsBelowLg()
  const isGridReady = useDeferredReady(!!selectedStore)
  const widgetsEnabled = isGridReady && !isBelowLg
  // Lazy dialogs download once the grid is ready and idle, on every screen size: selling offline
  // needs checkout and the queue already in the browser
  useEffect(() => {
    if (isGridReady) preloadPosLazyDialogs()
  }, [isGridReady])
  const { selectedBranch, setSelectedBranch } = useSelectedBranch()
  const {
    isSaleBlocked,
    isSaleGatePending,
    isOpenDialogOpen: isOpenCashShiftDialogOpen,
    setOpenDialogOpen: setOpenCashShiftDialogOpen,
    requestOpenDialog: requestOpenCashShiftDialog,
    refresh: refreshCashShift,
    shift: cashShift,
  } = usePosCashShift()
  const {
    isPanelOpen: isCashShiftPanelOpen,
    isCloseDialogOpen: isCloseCashShiftDialogOpen,
    closeCloseDialog: closeCloseCashShiftDialog,
    movementDialogType: cashMovementDialogType,
    closeMovementDialog: closeCashMovementDialog,
    supplierPaymentToPay,
    closePaySupplierPaymentDialog,
  } = usePosCashShiftDialogs()
  const { isOpen: isCheckoutOpen, openDialog, setValues, values: checkoutValues } = usePosCheckoutContext()
  const storeId = selectedStore?.id
  // Which branch the POS sells from (chosen once here, not in the selectors that remount)
  usePosSelectionSync()
  // Checkout settings come with the startup (minimum amount, etc.); never another store's
  const { storeData, startup, savedAt, reloadStartup } = usePosStartup()
  const checkoutSettings = storeData && storeData.storeId === storeId ? storeData.checkoutSettings : null
  // Asks for what the checkout needs (methods, settings, number) when it opens or is about to
  const { ensureFresh } = usePosPaymentMethods()
  // Branches for the open-shift dialog; not loaded outside the cash registers flag
  const {
    branches: cashBranches,
    status: cashBranchesStatus,
    reload: reloadCashBranches,
  } = usePosBranchesState(storeId && isCashRegistersAvailable(storeId) ? storeId : undefined)
  const subdomain = selectedStore?.subdomain ?? ''
  const branchId = selectedBranch?.id
  const taxRate = selectedStore?.taxRate ?? 0
  // The sales charged without connection go up from the global queue (OfflineQueueProvider, one instance for the whole
  // app). Here: only this cashier's, for this store: the POS tells the provider which store is selected
  const { setActiveStoreId, ...offlineQueue } = usePosOfflineQueue()
  useEffect(() => {
    setActiveStoreId(storeId ?? null)
    return () => setActiveStoreId(null)
  }, [storeId, setActiveStoreId])
  // The saved data gave way to the server's (the network came back): the shift, seeded from the device, asks again
  const hadSavedDataRef = useRef(false)
  useEffect(() => {
    if (savedAt) {
      hadSavedDataRef.current = true
    } else if (hadSavedDataRef.current) {
      hadSavedDataRef.current = false
      void refreshCashShift()
    }
  }, [savedAt, refreshCashShift])
  const [pendingStoreChange, setPendingStoreChange] = useState<PosStore | null>(null)

  const [scanOpen, setScanOpen] = useState(false)
  const [lastOrdersOpen, setLastOrdersOpen] = useState(false)
  const [offlineQueueOpen, setOfflineQueueOpen] = useState(false)
  // Always-mounted pieces load on their first request and then stay mounted (they keep state)
  const mountCheckout = useHasOpened(isCheckoutOpen)
  const mountCashShiftPanel = useHasOpened(isCashShiftPanelOpen)
  const mountLastOrders = useHasOpened(lastOrdersOpen)
  const mountOfflineQueue = useHasOpened(offlineQueueOpen)
  const [fulfillmentType, setFulfillmentType] = useState<'PICKUP' | 'DELIVERY'>('PICKUP')
  const [selectedCartItemIndex, setSelectedCartItemIndex] = useState<number | null>(null)
  const [selectedSearchIndex, setSelectedSearchIndex] = useState<number | null>(null)
  const fulfillmentOptions = resolveBranchFulfillmentOptions(
    selectedBranch,
    selectedStore?.defaultFulfillmentType,
    fulfillmentType
  )
  const effectiveFulfillmentType = fulfillmentOptions.resolvedFulfillmentType

  const { nextSaleNumber, refresh: fetchNextSaleNumber } = usePosSaleNumber(storeId)
  const { query, setQuery, results: variantResults, isPending } = usePosProductSearch(storeId ?? null, branchId ?? null)
  const { cartItems, setCartItems, handleIncrease, handleDecrease, handleRemove, handleAddToCart } = usePosCart()
  // While the checkout is open its modality/mode drive the price (shipping, minimum);
  // otherwise the footer toggle and the store's default mode do.
  const checkoutFulfillmentType = resolveBranchFulfillmentOptions(
    selectedBranch,
    selectedStore?.defaultFulfillmentType,
    checkoutValues.fulfillmentType
  ).resolvedFulfillmentType
  const pricing = usePosCartPricing({
    storeId,
    branchId,
    cartItems,
    setCartItems,
    fulfillmentType: isCheckoutOpen ? checkoutFulfillmentType : effectiveFulfillmentType,
    taxRate,
    minimumOrderAmount: checkoutSettings?.minimumOrderAmount ?? null,
  })
  const { isScanning, handleScan, scanInputRef } = usePosBarcodeHandler({
    storeId,
    isCheckoutOpen,
    isSaleBlocked,
    setCartItems,
    setQuery,
  })

  // Intercept store changes dispatched by PosStoreSelector.
  // If cart is empty, apply immediately. If not, show confirmation dialog.
  useEffect(() => {
    const handler = (e: Event) => {
      const store = (e as CustomEvent<PosStore>).detail
      if (cartItems.length === 0) {
        setSelectedStore(store)
      } else {
        setPendingStoreChange(store)
      }
    }
    document.addEventListener('pos:requestStoreChange', handler)
    return () => document.removeEventListener('pos:requestStoreChange', handler)
  }, [cartItems.length, setSelectedStore])

  // What the POS can sell of each cart item (point 11): rechecked when an item is
  // added or the branch changes. Items with nothing sellable at the branch are
  // flagged outOfStock; quantities above the good units show "incluye N vencidas".
  const cartVariantKey = cartItems.map((i) => i.variantId).sort().join(',')
  const stockBranchRef = useRef(branchId)
  useEffect(() => {
    if (!branchId || !storeId || !cartVariantKey) return
    const branchChanged = stockBranchRef.current !== branchId
    stockBranchRef.current = branchId
    const variantIds = cartVariantKey.split(',')
    getPosStockAvailabilityAction({ storeId, branchId, variantIds }).then((result) => {
      if (result.hasError || !result.payload) return
      const stockMap = result.payload
      const isOut = (id: string) => !!stockMap[id]?.tracked && stockMap[id].available + stockMap[id].expired === 0
      setCartItems((prev) =>
        prev.map((item) => {
          const stock = stockMap[item.variantId]
          if (!stock) return item
          return {
            ...item,
            trackInventory: stock.tracked,
            availableStock: stock.available,
            expiredStock: stock.expired,
            outOfStock: isOut(item.variantId),
          }
        })
      )
      if (branchChanged && variantIds.some(isOut)) toast.warning(t('branchStockWarning'))
    }).catch(() => {
      // No response: nothing is flagged as out of stock, the sale goes on and the server re-checks on upload
    })
  }, [branchId, storeId, cartVariantKey, setCartItems, t])

  useEffect(() => { setSelectedSearchIndex(null) }, [query])

  // Blur the search input when entering grid-navigation mode so ←/→ work freely
  useEffect(() => {
    if (selectedSearchIndex !== null) {
      document.querySelector<HTMLInputElement>('[data-pos-search-container] input')?.blur()
    }
  }, [selectedSearchIndex])

  usePosZustandSync({
    hasCartItems: cartItems.length > 0,
    hasSearchResults: variantResults.length > 0,
    hasActiveSearch: query.length > 0,
    isCheckoutOpen,
  })

  const handleToolbarAction = useCallback((actionId: string) => {
    if (actionId === 'void') {
      setCartItems([])
      toast(t('cartCleared'))
    }
  }, [t, setCartItems])

  const handleCheckout = useCallback(() => {
    if (!storeId || !branchId) return
    if (cartItems.length === 0) return
    // The shift is still loading in an "Obligatorio" store: wait for the answer
    if (isSaleGatePending) return
    // "Obligatorio" without a shift: the server would reject the sale — open the register first
    // (only with "Operar caja"; anyone else is told why)
    if (isSaleBlocked) {
      requestOpenCashShiftDialog()
      return
    }
    // Prefill with the order total the server will charge (products after campaigns + tax + shipping)
    const total = pricing.totals.total
    // Preserve the payment method the user already selected; only default to CASH on first open
    const existingMethod = checkoutValues.payments[0]?.method ?? 'CASH'
    // Opening in "Reservar" with a default deposit: the row is born with the deposit, not the full total
    const initialMode = (selectedStore?.defaultCheckoutMode as PosCheckoutFormState['checkoutMode']) || 'PAID'
    const depositPercent = selectedStore?.depositDefaultPercent
    const openingDeposit = initialMode === 'RESERVED' ? depositAmount(total, depositPercent) : null
    const payments = [{ id: nanoid(), method: existingMethod, amount: (openingDeposit ?? total).toFixed(2) }]
    setValues({
      checkoutMode: initialMode,
      pickupBranchId: effectiveFulfillmentType === 'PICKUP' ? branchId : '',
      fulfillmentType: effectiveFulfillmentType,
      payments,
    })
    openDialog()
    ensureFresh('open')
    // Always re-price on open; move the prefilled amount if the fresh total differs
    void pricing.refresh().then((fresh) => {
      if (fresh) {
        setValues({
          payments: resyncOpeningPaymentRow(payments, total, fresh.totals.total, { mode: initialMode, percent: depositPercent }),
        })
      }
    })
  }, [cartItems, branchId, storeId, selectedStore, effectiveFulfillmentType, pricing, setValues, openDialog, checkoutValues.payments, isSaleBlocked, isSaleGatePending, requestOpenCashShiftDialog, ensureFresh])

  // A shift was just opened: sell from its branch (and remember it), then reload the shift
  const handleCashShiftOpened = useCallback((result: OpenCashShiftResult) => {
    const shiftBranch = cashBranches.find((b) => b.id === result.branchId)
    if (shiftBranch) setSelectedBranch(shiftBranch)
    if (storeId) {
      void getQueueOwnerId().then((ownerId) => rememberPosBranchId(ownerId, storeId, result.branchId))
    }
    void refreshCashShift()
  }, [cashBranches, setSelectedBranch, storeId, refreshCashShift])

  useKeyboardShortcuts({
    isInPos: true,
    // Any cash dialog open (typing in one must not fire a one-letter shortcut)
    disabled:
      isCheckoutOpen ||
      isOpenCashShiftDialogOpen ||
      isCloseCashShiftDialogOpen ||
      cashMovementDialogType !== null ||
      supplierPaymentToPay !== null ||
      isCashShiftPanelOpen,
    hasGridSelection: selectedSearchIndex !== null,
    hasCartItems: cartItems.length > 0,
    hasSearchResults: variantResults.length > 0,
    onCheckout: handleCheckout,
    onScan: () => setScanOpen(true),
    onVoidCart: () => handleToolbarAction('void'),
    onFocusSearch: () => {
      document.querySelector<HTMLInputElement>('[data-pos-search-container] input')?.focus()
    },
    onExitGridNav: () => {
      setSelectedSearchIndex(null)
      setTimeout(() => {
        document.querySelector<HTMLInputElement>('[data-pos-search-container] input')?.focus()
      }, 0)
    },
    onClearSearch: () => {
      setQuery('')
      setSelectedCartItemIndex(null)
      setSelectedSearchIndex(null)
      document.querySelector<HTMLInputElement>('[data-pos-search-container] input')?.blur()
    },
    onQuantityChange: (direction) => {
      const index = selectedCartItemIndex ?? cartItems.length - 1
      const item = cartItems[index]
      if (!item) return
      if (direction === 'up') handleIncrease(item.id)
      else handleDecrease(item.id)
    },
    onAddSelectedSearchResult: () => {
      const firstInStockIndex = variantResults.findIndex((r) => !isPosVariantOutOfStock(r))
      const index = selectedSearchIndex ?? (firstInStockIndex >= 0 ? firstInStockIndex : 0)
      const result = variantResults[index]
      if (!result) return
      if (isPosVariantOutOfStock(result)) {
        toast.error(t('outOfStock'), { description: result.productName })
        return
      }
      handleAddToCart(result)
      setQuery('')
      setSelectedSearchIndex(null)
    },
    onSearchNavLeft: () => {
      setSelectedSearchIndex((prev) => {
        if (!variantResults.length) return null
        if (prev === null) return 0
        return Math.max(0, prev - 1)
      })
    },
    onSearchNavRight: () => {
      setSelectedSearchIndex((prev) => {
        if (!variantResults.length) return null
        if (prev === null) return 0
        return Math.min(variantResults.length - 1, prev + 1)
      })
    },
    onSearchNavUp: () => {
      setSelectedSearchIndex((prev) => {
        if (!variantResults.length) return null
        const grid = document.querySelector<HTMLElement>('[data-pos-results-grid]')
        const cols = grid ? window.getComputedStyle(grid).gridTemplateColumns.split(' ').length : 4
        if (prev === null) return variantResults.length - 1
        return Math.max(0, prev - cols)
      })
    },
    onSearchNavDown: () => {
      setSelectedSearchIndex((prev) => {
        if (!variantResults.length) return null
        const grid = document.querySelector<HTMLElement>('[data-pos-results-grid]')
        const cols = grid ? window.getComputedStyle(grid).gridTemplateColumns.split(' ').length : 4
        if (prev === null) return 0
        return Math.min(variantResults.length - 1, prev + cols)
      })
    },
    onCartNavUp: () => {
      setSelectedCartItemIndex((prev) => {
        if (cartItems.length === 0) return null
        if (prev === null) return cartItems.length - 1
        return Math.max(0, prev - 1)
      })
    },
    onCartNavDown: () => {
      setSelectedCartItemIndex((prev) => {
        if (cartItems.length === 0) return null
        if (prev === null) return 0
        return Math.min(cartItems.length - 1, prev + 1)
      })
    },
    onRemoveSelected: () => {
      const index = selectedCartItemIndex ?? cartItems.length - 1
      const item = cartItems[index]
      if (!item) return
      handleRemove(item.id)
      setSelectedCartItemIndex((prev) => {
        if (prev === null) return null
        return prev > 0 ? prev - 1 : cartItems.length > 1 ? 0 : null
      })
    },
    onOpenStoreSelector: () => document.dispatchEvent(new CustomEvent('shortcuts:pos:openStore')),
    onOpenBranchSelector: () => document.dispatchEvent(new CustomEvent('shortcuts:pos:openBranch')),
    onToggleFullscreen: toggleFullscreen,
    onOpenLastOrders: () => setLastOrdersOpen(true),
  })

  // Non-fullscreen desktop: the store/branch/sale-number selectors and the
  // connectivity + today's sales + fullscreen controls move into the
  // blueprint's tag/rev bar instead of PosHeader, so they're null here to
  // avoid mounting each selector's own data fetch twice (once in the bar,
  // once in PosHeader) — see the header rendering below.
  const showBlueprintBar = !isFullscreen && !isMobile
  const blueprintTag = showBlueprintBar ? (
    <>
      <PosStoreSelector />
      <PosBranchSelector />
      <PosSaleNumber />
      <PosCashShiftBar />
    </>
  ) : null
  const blueprintRev = showBlueprintBar ? (
    <>
      <PosHeaderIndicators />
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={toggleFullscreen}
        tooltip={t('enterFullscreen')}
        className="text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800"
        shortcutKey="F"
      >
        <Maximize2 className="w-4 h-4" />
      </Button>
    </>
  ) : null

  const mainContent = (
    <div className='flex flex-col gap-4 grow min-h-0'>
      <PosOfflineQueueBanner queue={offlineQueue} onOpen={() => setOfflineQueueOpen(true)} />
      {/* Something on screen comes from the copy saved on the device: it disappears by itself when the server answers */}
      {savedAt && <SavedDataBanner savedAt={savedAt} />}
      {(isFullscreen || isMobile) && (
        <PosHeader
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onOpenLastOrders={isMobile ? () => setLastOrdersOpen(true) : undefined}
        />
      )}
      {startup === 'empty' ? (
        <PosNoSavedDataState onRetry={async () => {
            if (reloadStartup) return reloadStartup()
            window.location.reload()
            return true
          }} />
      ) : isSaleBlocked ? (
        <PosCashShiftRequiredState />
      ) : isSaleGatePending ? (
        <PosCashShiftGatePending />
      ) : (
        <div className="grid grid-cols-1 flex-1 min-h-0 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="hidden lg:flex flex-col gap-4 min-h-0 lg:max-h-[calc(100dvh-8rem)]">
            <div className="flex-1 min-h-0 flex flex-col">
              <PosSearchResults
                query={query}
                onChange={setQuery}
                onScan={() => setScanOpen(true)}
                results={variantResults}
                isPending={isPending}
                onAddToCart={handleAddToCart}
                onClearSearch={() => setQuery('')}
                selectedIndex={selectedSearchIndex}
                onSelectIndex={setSelectedSearchIndex}
              />
            </div>
            <div className="grid grid-cols-2 shrink-0 border-t border-border">
              <PosTopProducts storeId={storeId ?? ''} subdomain={subdomain} onProductClick={setQuery} enabled={widgetsEnabled} />
              <PosLastOrders
                storeId={storeId ?? ''}
                subdomain={subdomain}
                onViewMore={() => setLastOrdersOpen(true)}
                cashShiftId={cashShift?.shiftId ?? null}
                enabled={widgetsEnabled}
              />
            </div>
          </div>

          <div className="relative flex flex-col gap-4 min-h-0 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-8rem)]">
            {/*
              Mobile only (lg:hidden — the lg+ left column covers search there).
              Idle/empty: a normal in-flow panel capped to 40dvh, stacked above
              the cart, so the search bar is always reachable. Once there's an
              active query, it switches to a focused overlay on top of the cart.
            */}
            <div
              className={cn(
                'flex flex-col lg:hidden',
                query.length > 0
                  ? 'absolute inset-0 z-10 rounded-md bg-background/85 backdrop-blur-md'
                  : 'shrink-0 max-h-[40dvh]',
              )}
            >
              <PosSearchResults
                query={query}
                onChange={setQuery}
                onScan={() => setScanOpen(true)}
                results={variantResults}
                isPending={isPending}
                onAddToCart={handleAddToCart}
                onClearSearch={() => setQuery('')}
                selectedIndex={selectedSearchIndex}
                onSelectIndex={setSelectedSearchIndex}
              />
            </div>
            <div className="flex-1 min-h-0 flex">
              <IndustrialCard
                tag={
                  <span className="inline-flex items-center gap-1.5">
                    <ShoppingCart size={14} />
                    {t('currentOrderTitle')}
                  </span>
                }
                rev={
                  <span className="inline-flex items-center gap-2">
                    {nextSaleNumber != null && (
                      <span className="tabular-nums">
                        #{String(nextSaleNumber).padStart(4, '0')}
                      </span>
                    )}
                    {isScanning && <Spinner size="xs" />}
                  </span>
                }
                className="flex-1 min-h-0"
                contentClassName="gap-2 p-3 overflow-y-auto"
              >
                <div className='grow'>
                  {cartItems.length === 0 ? (
                    <PosEmptyState />
                  ) : (
                    <PosCartItems
                      cartItems={cartItems}
                      selectedIndex={selectedCartItemIndex}
                      onSelectIndex={setSelectedCartItemIndex}
                      onIncrease={handleIncrease}
                      onDecrease={handleDecrease}
                      onRemove={handleRemove}
                      showProductCost={selectedStore?.showProductCost}
                    />
                  )}
                </div>
                <PosScanFab onScan={handleScan} open={scanOpen} onOpenChange={setScanOpen} />
                <PosCheckoutFooter
                  cartItems={cartItems}
                  taxRate={taxRate}
                  fulfillmentType={effectiveFulfillmentType}
                  totals={pricing.totals}
                  isEstimated={pricing.isEstimated}
                  minimumOrderAmount={checkoutSettings?.minimumOrderAmount ?? null}
                  onFulfillmentToggle={() => setFulfillmentType((p) => p === 'PICKUP' ? 'DELIVERY' : 'PICKUP')}
                  onCheckout={handleCheckout}
                  onCheckoutIntent={() => ensureFresh('intent')}
                  onToolbarAction={handleToolbarAction}
                />
              </IndustrialCard>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <div
      className={isFullscreen ? 'fixed inset-0 z-200 bg-background flex flex-col pt-4' : 'contents'}
    >
      {/* Holds page focus so OS-level scanner keystrokes reach the DOM, not browser chrome */}
      <input ref={scanInputRef} readOnly tabIndex={-1} className="sr-only" data-scan-input />
      <PosHideBottomNav />
      {showBlueprintBar ? (
        <BlueprintFrame tag={blueprintTag} rev={blueprintRev} wide fixedPadding fillHeight>
          <Container className='grow flex p-0' innerClassName='grow flex flex-col'>
            {mainContent}
          </Container>
        </BlueprintFrame>
      ) : (
        <Container className='grow flex pb-4 pt-4' innerClassName='grow flex flex-col'>
          {mainContent}
        </Container>
      )}

      {mountCheckout && (
        <PosCheckoutFormDialog
          cartItems={cartItems}
          storeId={storeId ?? ''}
          branchId={branchId ?? ''}
          pricing={pricing}
          onSuccess={(result) => {
            setCartItems([])
            fetchNextSaleNumber()
            router.refresh()
            // The "últimas ventas" widget and drawer reload (R-11): `router.refresh()`
            // re-renders server components only, never these client lists. Only for
            // a sale the server created: a queued one (offline or no server answer)
            // comes without `result`, and the offline sync fires the event once it
            // uploads it
            if (result) window.dispatchEvent(new Event(POS_SALE_COMPLETED_EVENT))
          }}
          onClearCart={() => setCartItems([])}
        />
      )}

      {isOpenCashShiftDialogOpen && storeId && (
        <OpenCashShiftDialog
          storeId={storeId}
          branches={cashBranches}
          branchesStatus={cashBranchesStatus}
          onRetryBranches={reloadCashBranches}
          defaultBranchId={branchId ?? null}
          onOpenChange={setOpenCashShiftDialogOpen}
          onOpened={handleCashShiftOpened}
        />
      )}

      {/* Shift panel, close and movement dialogs (stage 10): once here, not in the bar that remounts */}
      {mountCashShiftPanel && <PosCashShiftPanel />}

      {isCloseCashShiftDialogOpen && storeId && (
        <CloseCashShiftDialog
          storeId={storeId}
          subdomain={subdomain}
          onOpenChange={(open) => { if (!open) closeCloseCashShiftDialog() }}
        />
      )}

      {cashMovementDialogType && cashShift && storeId && (
        <CashMovementDialog
          storeId={storeId}
          shiftId={cashShift.shiftId}
          initialType={cashMovementDialogType}
          onOpenChange={(open) => { if (!open) closeCashMovementDialog() }}
          onDone={() => void refreshCashShift()}
        />
      )}

      {supplierPaymentToPay && (
        <PaySupplierPaymentDialog
          payment={supplierPaymentToPay}
          onOpenChange={(open) => { if (!open) closePaySupplierPaymentDialog() }}
          onDone={() => void refreshCashShift()}
        />
      )}

      {mountOfflineQueue && (
        <PosOfflineQueueDrawer
          queue={offlineQueue}
          storeId={storeId ?? null}
          open={offlineQueueOpen}
          onClose={() => setOfflineQueueOpen(false)}
        />
      )}

      {mountLastOrders && (
        <PosLastOrdersDrawer
          storeId={storeId ?? null}
          subdomain={subdomain}
          open={lastOrdersOpen}
          onClose={() => setLastOrdersOpen(false)}
          cashShiftId={cashShift?.shiftId ?? null}
        />
      )}

      <ConfirmDialog
        open={pendingStoreChange !== null}
        onOpenChange={(open) => { if (!open) setPendingStoreChange(null) }}
        title={t('storeChangeTitle')}
        description={t('storeChangeDescription', { count: cartItems.length })}
        confirmLabel={t('storeChangeConfirm')}
        variant="destructive"
        onConfirm={() => {
          if (pendingStoreChange) setSelectedStore(pendingStoreChange)
          setCartItems([])
          setPendingStoreChange(null)
        }}
      />
    </div>
  )
}

/**
 * The POS screen with its cash shift (cash registers §6.1): the provider is
 * mounted once here, above every piece that reads it — the bar and the
 * branch selector remount between the blueprint bar and `PosHeader`, the
 * shift does not.
 */
function PosPageContentBody() {
  const { selectedStore } = useSelectedStore()
  const { storeData } = usePosStartup()
  // What the startup already knows of the shift: the hook asks for nothing while it is on its way
  const seed = resolvePosCashShiftSeed(selectedStore?.id, storeData)
  return (
    <PosCashShiftProvider storeId={selectedStore?.id} seed={seed}>
      <PosPageContentInner />
    </PosCashShiftProvider>
  )
}

export { PosPageContentBody }
