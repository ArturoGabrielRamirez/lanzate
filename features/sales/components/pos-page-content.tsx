'use client'

import { ShoppingCart } from 'lucide-react'
import { nanoid } from 'nanoid'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

import { BaseSurface } from '@/features/global/components/base-surface/base-surface'
import { Container } from '@/features/global/components/container'
import { Title } from '@/features/global/components/typography/title/title'
import { getLastSaleNumberAction } from '@/features/sales/actions/get-last-sale-number.action'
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
import type { CartItem, PosVariantResult } from '@/features/sales/types'

function PosPageContentBody() {
  useOfflineOrderSync()
  const [cartItems, setCartItems] = useState<CartItem[]>([])
  const t = useTranslations('store.sales.pos')
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen()
  const { selectedStore } = useSelectedStore()
  const { selectedBranch } = useSelectedBranch()
  const { openDialog, setValues } = usePosCheckoutContext()
  const storeId = selectedStore?.id
  const subdomain = selectedStore?.subdomain ?? ''
  const branchId = selectedBranch?.id
  const taxRate = selectedStore?.taxRate ?? 0

  const [nextSaleNumber, setNextSaleNumber] = useState<number | null>(null)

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

  const { query, setQuery, results, isPending } = usePosProductSearch(storeId ?? null, branchId ?? null)

  const variantResults: PosVariantResult[] = results.flatMap((product) =>
    product.variants.map((variant) => ({
      variantId: variant.id,
      productId: product.id,
      productName: product.name,
      sku: variant.sku,
      price: variant.price,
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
    const cartTotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
    setValues({
      pickupBranchId: branchId,
      payments: [{ id: nanoid(), method: 'CASH', amount: cartTotal.toFixed(2) }],
    })
    openDialog()
  }, [cartItems, branchId, storeId, setValues, openDialog])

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
          item.id === variant.variantId ? { ...item, quantity: item.quantity + 1 } : item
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
          <PosSearchBar value={query} onChange={setQuery} />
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
                        onIncrease={handleIncrease}
                        onDecrease={handleDecrease}
                        onRemove={handleRemove}
                      />
                    )}
                  </div>
                  {/* FAB anchored to bottom-right of the cart area */}
                  <PosScanFab onScan={handleScan} />
                  <PosCheckoutFooter
                    cartItems={cartItems}
                    taxRate={taxRate}

                    onCheckout={handleCheckout}
                    onToolbarAction={handleToolbarAction}
                  />
                </BaseSurface>
              </div>

            </div>
          </div>

        </div>
      </Container>

      <PosCheckoutFormDialog
        cartItems={cartItems}
        storeId={storeId ?? ''}
        branchId={branchId ?? ''}
        onSuccess={() => {
          setCartItems([])
          fetchNextSaleNumber()
        }}
      />
    </div>
  )
}

export { PosPageContentBody }
