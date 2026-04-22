'use client'

import { ShoppingCart } from 'lucide-react'
import { nanoid } from 'nanoid'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

import { BaseSurface } from '@/features/global/components/base-surface/base-surface'
import { Container } from '@/features/global/components/container'
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog'
import { ShortcutsStatusBar } from '@/features/global/components/keyboard-shortcuts'
import { Title } from '@/features/global/components/typography/title/title'
import { useKeyboardShortcuts } from '@/features/global/hooks/use-keyboard-shortcuts'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import { getLastSaleNumberAction } from '@/features/sales/actions/get-last-sale-number.action'
import { getVariantsStockAction } from '@/features/sales/actions/get-variants-stock.action'
import { PosCheckoutFormDialog } from '@/features/sales/components/checkout-form/pos-checkout-form-dialog'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { PosCartItems } from '@/features/sales/components/pos-cart-items'
import { PosCheckoutFooter } from '@/features/sales/components/pos-checkout-footer'
import { PosEmptyState } from '@/features/sales/components/pos-empty-state'
import { PosHeader } from '@/features/sales/components/pos-header'
import { PosHideBottomNav } from '@/features/sales/components/pos-hide-bottom-nav'
import { PosLastOrders } from '@/features/sales/components/pos-last-orders'
import { PosScanFab } from '@/features/sales/components/pos-scan-fab'
import { PosSearchBar } from '@/features/sales/components/pos-search-bar'
import { PosSearchResults } from '@/features/sales/components/pos-search-results'
import { PosTopProducts } from '@/features/sales/components/pos-top-products'
import { useFullscreen } from '@/features/sales/hooks/use-fullscreen'
import { useOfflineOrderSync } from '@/features/sales/hooks/use-offline-order-sync'
import { usePosProductSearch } from '@/features/sales/hooks/use-pos-product-search'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { CartItem, PosStore, PosVariantResult } from '@/features/sales/types'
import type { PosCheckoutFormState } from '@/features/sales/types/checkout-form.types'
import { calculateShippingCost } from '@/features/sales/utils/calculate-shipping-cost'
import { resolveBranchFulfillmentOptions } from '@/features/sales/utils/resolve-branch-fulfillment-options'
import { getStoreCheckoutSettingsAction } from '@/features/stores/actions/get-store-checkout-settings.action'
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types'
import { useRouter } from '@/i18n/navigation'

function PosPageContentBody() {
  useOfflineOrderSync()
  const router = useRouter()
  const { hintMode } = useKeyboardShortcutsStore()
  const [cartItems, setCartItems] = useState<CartItem[]>([])
  const t = useTranslations('store.sales.pos')
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen()
  const { selectedStore, setSelectedStore } = useSelectedStore()
  const { selectedBranch } = useSelectedBranch()
  const { isOpen: isCheckoutOpen, openDialog, setValues } = usePosCheckoutContext()
  const storeId = selectedStore?.id
  const subdomain = selectedStore?.subdomain ?? ''
  const branchId = selectedBranch?.id
  const taxRate = selectedStore?.taxRate ?? 0
  const [pendingStoreChange, setPendingStoreChange] = useState<PosStore | null>(null)

  const [nextSaleNumber, setNextSaleNumber] = useState<number | null>(null)
  const [scanOpen, setScanOpen] = useState(false)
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

  const fetchNextSaleNumber = useCallback(async () => {
    if (!storeId) return
    const result = await getLastSaleNumberAction(storeId)
    if (!result.hasError && result.payload != null) {
      setNextSaleNumber(result.payload)
    }
  }, [storeId])

  useEffect(() => {
    fetchNextSaleNumber()
  }, [fetchNextSaleNumber])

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

  const { query, setQuery, results, isPending } = usePosProductSearch(storeId ?? null, branchId ?? null)

  useEffect(() => {
    setSelectedSearchIndex(null)
  }, [query])

  // Blur the search input when the user enters grid-navigation mode (first ↓ press).
  // This lets ←/→ work freely without conflicting with cursor movement in the input.
  useEffect(() => {
    if (selectedSearchIndex !== null) {
      const input = document.querySelector<HTMLInputElement>('[data-pos-search-container] input')
      input?.blur()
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

  const handleScan = useCallback((code: string) => {
    // Placeholder: future product lookup by barcode
    console.log('Scanned barcode:', code)
  }, [])

  const handleToolbarAction = useCallback((actionId: string) => {
    if (actionId === 'void') {
      setCartItems([])
      toast(t('cartCleared'))
    }
  }, [t])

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
    setValues({
      checkoutMode: (selectedStore?.defaultCheckoutMode as PosCheckoutFormState['checkoutMode']) || 'PAID',
      pickupBranchId: effectiveFulfillmentType === 'PICKUP' ? branchId : '',
      fulfillmentType: effectiveFulfillmentType,
      payments: [{ id: nanoid(), method: 'CASH', amount: total.toFixed(2) }],
    })
    openDialog()
  }, [cartItems, branchId, storeId, selectedStore, effectiveFulfillmentType, checkoutSettings, setValues, openDialog])

  useKeyboardShortcuts({
    isInPos: true,
    disabled: isCheckoutOpen || hintMode === 'disabled',
    hasGridSelection: selectedSearchIndex !== null,
    hasCartItems: cartItems.length > 0,
    hasSearchResults: variantResults.length > 0,
    onCheckout: handleCheckout,
    onScan: () => setScanOpen(true),
    onVoidCart: () => handleToolbarAction('void'),
    onFocusSearch: () => {
      const input = document.querySelector<HTMLInputElement>('[data-pos-search-container] input')
      input?.focus()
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
      // Use selected item if any, otherwise fall back to last item
      const index = selectedCartItemIndex ?? cartItems.length - 1
      const item = cartItems[index]
      if (!item) return
      if (direction === 'up') handleIncrease(item.id)
      else handleDecrease(item.id)
    },
    onAddSelectedSearchResult: () => {
      const index = selectedSearchIndex ?? 0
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
  })

  const handleIncrease = useCallback((id: string) => {
    setCartItems((prev) =>
      prev.map((item) => item.id === id ? { ...item, quantity: item.quantity + 1 } : item)
    )
  }, [])

  const handleDecrease = useCallback((id: string) => {
    const item = cartItems.find((i) => i.id === id)
    setCartItems((prev) =>
      prev
        .map((i) => i.id === id ? { ...i, quantity: i.quantity - 1 } : i)
        .filter((i) => i.quantity > 0)
    )
    if (item && item.quantity === 1) {
      toast(t('removedFromCart'), { description: item.name })
    }
  }, [cartItems, t])

  const handleRemove = useCallback((id: string) => {
    const item = cartItems.find((i) => i.id === id)
    setCartItems((prev) => prev.filter((i) => i.id !== id))
    if (item) toast(t('removedFromCart'), { description: item.name })
  }, [cartItems, t])

  const handleAddToCart = useCallback((variant: PosVariantResult) => {
    if (variant.totalStock <= 0) return

    setCartItems((prev) => {
      const existing = prev.find((item) => item.id === variant.variantId)
      if (existing) {
        return prev.map((item) =>
          item.id === variant.variantId ? { ...item, quantity: item.quantity + 1, outOfStock: false } : item
        )
      }
      const displayName = variant.variantLabel
        ? `${variant.productName} · ${variant.variantLabel}`
        : variant.productName
      return [
        ...prev,
        {
          id: variant.variantId,
          productId: variant.productId,
          variantId: variant.variantId,
          name: displayName,
          price: variant.price,
          cost: variant.cost,
          quantity: 1,
          imageUrl: variant.imageUrl ?? undefined,
        },
      ]
    })
    toast.success(t('addedToCart'), { description: variant.productName })
  }, [t])

  return (
    // Force dark mode for the POS regardless of user's theme preference.
    // Portal-based components (dialogs, drawers) inherit from the document root.
    // When fullscreen, the wrapper covers the entire viewport (including the sticky header)
    // via a fixed overlay with z-index higher than the header's z-50.
    <div className={isFullscreen ? 'fixed inset-0 z-200 bg-background flex flex-col pt-4' : 'contents'}>
      <PosHideBottomNav />
      <Container className='grow flex pb-4' innerClassName='grow flex flex-col'>
        <div className='flex flex-col gap-4 grow min-h-0'>
          <PosHeader
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
          />
          <PosSearchBar value={query} onChange={setQuery} onScan={() => setScanOpen(true)} />
          {/* Search results panel — visible only when there is an active query */}
          <div className="grid grid-cols-1 gap-4 flex-1 min-h-0 lg:grid-cols-[minmax(0,1fr)_420px]">
            {/* Left column: search results + placeholders (desktop only) */}
            <div className="hidden lg:flex flex-col gap-4 min-h-0">
              <div className="flex-1 min-h-0 overflow-y-auto">
                <PosSearchResults
                  query={query}
                  results={variantResults}
                  isPending={isPending}
                  onAddToCart={handleAddToCart}
                  onClearSearch={() => setQuery('')}
                  selectedIndex={selectedSearchIndex}
                  onSelectIndex={setSelectedSearchIndex}
                />
              </div>

              <div className="grid grid-cols-2 gap-4 shrink-0">
                <PosTopProducts storeId={storeId ?? ''} subdomain={subdomain} onProductClick={setQuery} />
                <PosLastOrders storeId={storeId ?? ''} subdomain={subdomain} />
              </div>
            </div>

            {/* Right column: cart (sticky on desktop) */}
            <div className="relative flex flex-col gap-4 min-h-0 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-8rem)]">
              {/* Mobile: search results float over the cart when there is an active query */}
              {query.length > 0 && (
                <div className="absolute inset-0 z-10 overflow-y-auto rounded-md bg-background/85 backdrop-blur-md lg:hidden">
                  <PosSearchResults
                    query={query}
                    results={variantResults}
                    isPending={isPending}
                    onAddToCart={handleAddToCart}
                    onClearSearch={() => setQuery('')}
                    selectedIndex={selectedSearchIndex}
                    onSelectIndex={setSelectedSearchIndex}
                  />
                </div>
              )}
              <div className="flex-1 min-h-0 flex">
                <BaseSurface className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-2" rounded="md" grainy>
                  <div className="flex items-center gap-2">
                    <ShoppingCart className='text-muted-foreground' />
                    <Title size='xs' className='text-muted-foreground'>{t('currentOrderTitle')}</Title>
                    {nextSaleNumber != null && (
                      <span className="font-mono text-xs text-muted-foreground">
                        #{String(nextSaleNumber).padStart(4, '0')}
                      </span>
                    )}
                  </div>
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
                  {/* FAB anchored to bottom-right of the cart area */}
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
                </BaseSurface>
              </div>

            </div>
          </div>

        </div>
      </Container>

      <ShortcutsStatusBar
        hasCartItems={cartItems.length > 0}
        hasSearchResults={variantResults.length > 0}
        hasActiveSearch={query.length > 0}
        isCheckoutOpen={isCheckoutOpen}
      />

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
