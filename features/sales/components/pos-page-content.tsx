'use client'

import { ClipboardList, Loader2, Maximize2, ShoppingCart } from 'lucide-react'
import { nanoid } from 'nanoid'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/features/global/components/button/button'
import { Container } from '@/features/global/components/container'
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog'
import { IndustrialCard } from '@/features/global/components/industrial-card'
import { useKeyboardShortcuts } from '@/features/global/hooks/use-keyboard-shortcuts'
import { BlueprintFrame } from '@/features/landing/components/industrial/blueprint-frame'
import { getVariantsStockAction } from '@/features/sales/actions/get-variants-stock.action'
import { PosCheckoutFormDialog } from '@/features/sales/components/checkout-form/pos-checkout-form-dialog'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { PosBranchSelector } from '@/features/sales/components/pos-branch-selector'
import { PosCartItems } from '@/features/sales/components/pos-cart-items'
import { PosCheckoutFooter } from '@/features/sales/components/pos-checkout-footer'
import { PosEmptyState } from '@/features/sales/components/pos-empty-state'
import { PosHeader } from '@/features/sales/components/pos-header'
import { PosHeaderIndicators } from '@/features/sales/components/pos-header-indicators'
import { PosHideBottomNav } from '@/features/sales/components/pos-hide-bottom-nav'
import { PosLastOrders } from '@/features/sales/components/pos-last-orders'
import { PosLastOrdersDrawer } from '@/features/sales/components/pos-last-orders-drawer'
import { PosSaleNumber } from '@/features/sales/components/pos-sale-number'
import { PosScanFab } from '@/features/sales/components/pos-scan-fab'
import { PosSearchResults } from '@/features/sales/components/pos-search-results'
import { PosStoreSelector } from '@/features/sales/components/pos-store-selector'
import { PosTopProducts } from '@/features/sales/components/pos-top-products'
import { useFullscreen } from '@/features/sales/hooks/use-fullscreen'
import { useOfflineOrderSync } from '@/features/sales/hooks/use-offline-order-sync'
import { usePosBarcodeHandler } from '@/features/sales/hooks/use-pos-barcode-handler'
import { usePosCart } from '@/features/sales/hooks/use-pos-cart'
import { usePosProductSearch } from '@/features/sales/hooks/use-pos-product-search'
import { usePosSaleNumber } from '@/features/sales/hooks/use-pos-sale-number'
import { usePosZustandSync } from '@/features/sales/hooks/use-pos-zustand-sync'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { PosStore, PosVariantResult } from '@/features/sales/types'
import type { PosCheckoutFormState } from '@/features/sales/types/checkout-form.types'
import { calculateShippingCost } from '@/features/sales/utils/calculate-shipping-cost'
import { resolveBranchFulfillmentOptions } from '@/features/sales/utils/resolve-branch-fulfillment-options'
import { useIsMobile } from '@/features/shadcn/hooks/use-mobile'
import { cn } from '@/features/shadcn/utils/cn'
import { getStoreCheckoutSettingsAction } from '@/features/stores/actions/get-store-checkout-settings.action'
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types'
import { useRouter } from '@/i18n/navigation'

function PosPageContentBody() {
  useOfflineOrderSync()

  const router = useRouter()
  const t = useTranslations('store.sales.pos')
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen()
  const isMobile = useIsMobile()
  const { selectedStore, setSelectedStore } = useSelectedStore()
  const { selectedBranch } = useSelectedBranch()
  const { isOpen: isCheckoutOpen, openDialog, setValues, values: checkoutValues } = usePosCheckoutContext()
  const storeId = selectedStore?.id
  const subdomain = selectedStore?.subdomain ?? ''
  const branchId = selectedBranch?.id
  const taxRate = selectedStore?.taxRate ?? 0
  const [pendingStoreChange, setPendingStoreChange] = useState<PosStore | null>(null)

  const [scanOpen, setScanOpen] = useState(false)
  const [lastOrdersOpen, setLastOrdersOpen] = useState(false)
  const [checkoutSettings, setCheckoutSettings] = useState<CheckoutSettingsRow | null>(null)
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
  const { query, setQuery, results, isPending } = usePosProductSearch(storeId ?? null, branchId ?? null)
  const { cartItems, setCartItems, handleIncrease, handleDecrease, handleRemove, handleAddToCart } = usePosCart(storeId ?? undefined)
  const { isScanning, handleScan, scanInputRef } = usePosBarcodeHandler({
    storeId,
    isCheckoutOpen,
    setCartItems,
    setQuery,
  })

  useEffect(() => {
    if (!storeId) return
    getStoreCheckoutSettingsAction(storeId).then((result) => {
      if (!result.hasError && result.payload) setCheckoutSettings(result.payload)
    })
  }, [storeId])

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

  // When the branch changes, recheck stock for existing cart items.
  // Items not found in the new branch's inventory are flagged as outOfStock.
  useEffect(() => {
    if (!branchId || !storeId || cartItems.length === 0) return
    const variantIds = cartItems.map((i) => i.variantId)
    getVariantsStockAction(variantIds, branchId, storeId).then((result) => {
      if (result.hasError || !result.payload) return
      const stockMap = result.payload
      const anyOutOfStock = variantIds.some((id) => (stockMap[id] ?? 0) === 0)
      setCartItems((prev) =>
        prev.map((item) => ({ ...item, outOfStock: (stockMap[item.variantId] ?? 0) === 0 }))
      )
      if (anyOutOfStock) toast.warning(t('branchStockWarning'))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId])

  useEffect(() => { setSelectedSearchIndex(null) }, [query])

  // Blur the search input when entering grid-navigation mode so ←/→ work freely
  useEffect(() => {
    if (selectedSearchIndex !== null) {
      document.querySelector<HTMLInputElement>('[data-pos-search-container] input')?.blur()
    }
  }, [selectedSearchIndex])

  const variantResults: PosVariantResult[] = results.flatMap((product) =>
    product.variants.map((variant) => ({
      variantId: variant.id,
      productId: product.id,
      productName: product.name,
      sku: variant.sku,
      price: variant.price,
      cost: 0,
      promotionalPrice: variant.promotionalPrice ?? null,
      totalStock: variant.totalStock,
      imageUrl: product.images[0]?.url ?? null,
      variantLabel:
        variant.attributeValues && variant.attributeValues.length > 0
          ? variant.attributeValues.map((av) => av.value).join(' / ')
          : null,
    }))
  )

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
    const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const shipping = calculateShippingCost(
      subtotal,
      effectiveFulfillmentType,
      checkoutSettings?.shippingFlatRate,
      checkoutSettings?.shippingFreeAbove
    )
    const total = subtotal + shipping
    // Preserve the payment method the user already selected; only default to CASH on first open
    const existingMethod = checkoutValues.payments[0]?.method ?? 'CASH'
    setValues({
      checkoutMode: (selectedStore?.defaultCheckoutMode as PosCheckoutFormState['checkoutMode']) || 'PAID',
      pickupBranchId: effectiveFulfillmentType === 'PICKUP' ? branchId : '',
      fulfillmentType: effectiveFulfillmentType,
      payments: [{ id: nanoid(), method: existingMethod, amount: total.toFixed(2) }],
    })
    openDialog()
  }, [cartItems, branchId, storeId, selectedStore, effectiveFulfillmentType, checkoutSettings, setValues, openDialog, checkoutValues.payments])

  useKeyboardShortcuts({
    isInPos: true,
    disabled: isCheckoutOpen,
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
      const firstInStockIndex = variantResults.findIndex((r) => r.totalStock > 0)
      const index = selectedSearchIndex ?? (firstInStockIndex >= 0 ? firstInStockIndex : 0)
      const result = variantResults[index]
      if (!result) return
      if (result.totalStock <= 0) {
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
    </>
  ) : null
  const blueprintRev = showBlueprintBar ? (
    <>
      <PosHeaderIndicators />
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => setLastOrdersOpen(true)}
        tooltip={t('lastOrdersDrawer.openButton')}
        className="text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800"
        shortcutKey="L"
      >
        <ClipboardList className="w-4 h-4" />
      </Button>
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
      {(isFullscreen || isMobile) && (
        <PosHeader
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onOpenLastOrders={() => setLastOrdersOpen(true)}
        />
      )}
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
            <PosTopProducts storeId={storeId ?? ''} subdomain={subdomain} onProductClick={setQuery} />
            <PosLastOrders storeId={storeId ?? ''} subdomain={subdomain} />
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
                  {isScanning && <Loader2 className="h-3 w-3 animate-spin" />}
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
                shippingCost={calculateShippingCost(
                  cartItems.reduce((s, i) => s + i.price * i.quantity, 0),
                  effectiveFulfillmentType,
                  checkoutSettings?.shippingFlatRate,
                  checkoutSettings?.shippingFreeAbove,
                )}
                shippingFlatRate={checkoutSettings?.shippingFlatRate ?? null}
                minimumOrderAmount={checkoutSettings?.minimumOrderAmount ?? null}
                onFulfillmentToggle={() => setFulfillmentType((p) => p === 'PICKUP' ? 'DELIVERY' : 'PICKUP')}
                onCheckout={handleCheckout}
                onToolbarAction={handleToolbarAction}
              />
            </IndustrialCard>
          </div>
        </div>
      </div>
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

      <PosCheckoutFormDialog
        cartItems={cartItems}
        storeId={storeId ?? ''}
        branchId={branchId ?? ''}
        taxRate={taxRate}
        onSuccess={() => {
          setCartItems([])
          fetchNextSaleNumber()
          router.refresh()
        }}
        onClearCart={() => setCartItems([])}
      />

      <PosLastOrdersDrawer
        storeId={storeId ?? null}
        open={lastOrdersOpen}
        onClose={() => setLastOrdersOpen(false)}
      />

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

export { PosPageContentBody }
