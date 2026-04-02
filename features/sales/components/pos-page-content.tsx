'use client'

import { ReceiptText, Sparkles } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useCallback, useState } from 'react'

import { Container } from '@/features/global/components/container'
import { Item } from '@/features/global/components/item/item'
import type { ProductListItem } from '@/features/products/types/product.types'
import { PosCheckoutFormDialog } from '@/features/sales/components/checkout-form/pos-checkout-form-dialog'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { PosCartItems } from '@/features/sales/components/pos-cart-items'
import { PosCheckoutFooter } from '@/features/sales/components/pos-checkout-footer'
import { PosEmptyState } from '@/features/sales/components/pos-empty-state'
import { PosHeader } from '@/features/sales/components/pos-header'
import { PosScanFab } from '@/features/sales/components/pos-scan-fab'
import { PosSearchBar } from '@/features/sales/components/pos-search-bar'
import { PosSearchResults } from '@/features/sales/components/pos-search-results'
import { useFullscreen } from '@/features/sales/hooks/use-fullscreen'
import { useOfflineOrderSync } from '@/features/sales/hooks/use-offline-order-sync'
import { usePosProductSearch } from '@/features/sales/hooks/use-pos-product-search'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { CartItem } from '@/features/sales/types'

function PosPageContentBody() {
  useOfflineOrderSync()
  const [cartItems, setCartItems] = useState<CartItem[]>([])
  const t = useTranslations('sales.pos')
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen()
  const { selectedStore } = useSelectedStore()
  const { selectedBranch } = useSelectedBranch()
  const { openDialog } = usePosCheckoutContext()
  const storeId = selectedStore?.id
  const branchId = selectedBranch?.id

  const { query, setQuery, results, isPending } = usePosProductSearch(storeId ?? null)

  const handleScan = useCallback((code: string) => {
    // Placeholder: future product lookup by barcode
    console.log('Scanned barcode:', code)
  }, [])

  const handleToolbarAction = useCallback((actionId: string) => {
    if (actionId === 'void') {
      setCartItems([])
    }
  }, [])

  const handleCheckout = useCallback(() => {
    if (!storeId || !branchId) return
    if (cartItems.length === 0) return
    openDialog()
  }, [cartItems, branchId, storeId, openDialog])

  const handleIncrease = useCallback((id: string) => {
    setCartItems((prev) =>
      prev.map((item) => item.id === id ? { ...item, quantity: item.quantity + 1 } : item)
    )
  }, [])

  const handleDecrease = useCallback((id: string) => {
    setCartItems((prev) =>
      prev
        .map((item) => item.id === id ? { ...item, quantity: item.quantity - 1 } : item)
        .filter((item) => item.quantity > 0)
    )
  }, [])

  const handleRemove = useCallback((id: string) => {
    setCartItems((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const handleAddToCart = useCallback((product: ProductListItem) => {
    const firstInStockVariant = product.variants.find((variant) => variant.totalStock > 0)
    const firstVariant = firstInStockVariant ?? product.variants[0]
    if (!firstVariant || firstVariant.totalStock <= 0) return

    setCartItems((prev) => {
      const existing = prev.find((item) => item.id === firstVariant.id)
      if (existing) {
        return prev.map((item) =>
          item.id === firstVariant.id ? { ...item, quantity: item.quantity + 1 } : item
        )
      }
      return [
        ...prev,
        {
          id: firstVariant.id,
          productId: product.id,
          variantId: firstVariant.id,
          name: product.name,
          price: firstVariant.price,
          quantity: 1,
          imageUrl: product.images[0]?.url,
        },
      ]
    })
  }, [])

  return (
    // Force dark mode for the POS regardless of user's theme preference.
    // Portal-based components (dialogs, drawers) inherit from the document root.
    // When fullscreen, the wrapper covers the entire viewport (including the sticky header)
    // via a fixed overlay with z-index higher than the header's z-50.
    <div className={isFullscreen ? 'fixed inset-0 z-200 bg-background flex flex-col pt-4' : 'contents'}>
      <Container className='grow flex pb-4' innerClassName='grow flex flex-col'>
        <div className='flex flex-col gap-4 grow min-h-0'>
          <PosHeader
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
          />
          <PosSearchBar value={query} onChange={setQuery} />
          {/* Search results panel — visible only when there is an active query */}
          <div className="grid grid-cols-1 gap-4 flex-1 min-h-0 lg:grid-cols-[minmax(0,1fr)_420px]">
            {/* Left column: search results + placeholders */}
            <div className="flex flex-col gap-4 min-h-0">
              <div className="max-h-[45vh] overflow-y-auto shrink-0 lg:max-h-none lg:flex-1 lg:min-h-0">
                <PosSearchResults
                  query={query}
                  results={results}
                  isPending={isPending}
                  onAddToCart={handleAddToCart}
                />
              </div>

              <div className="hidden lg:grid grid-cols-2 gap-4 shrink-0">
                <Item
                  variant="muted"
                  layout="vertical"
                  icon={<Sparkles className="size-5" />}
                  label={t('topProductsPlaceholderTitle')}
                  description={t('topProductsPlaceholderDescription')}
                  className="w-full justify-center border-dashed! opacity-50"
                />
                <Item
                  variant="muted"
                  layout="vertical"
                  icon={<ReceiptText className="size-5" />}
                  label={t('lastOrdersPlaceholderTitle')}
                  description={t('lastOrdersPlaceholderDescription')}
                  className="w-full justify-center border-dashed! opacity-50"
                />
              </div>
            </div>

            {/* Right column: cart (sticky on desktop) */}
            <div className="relative flex flex-col gap-4 min-h-0 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-8rem)]">
              <div className="flex-1 overflow-y-auto min-h-0 flex">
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
                onCheckout={handleCheckout}
                onToolbarAction={handleToolbarAction}
              />
            </div>
          </div>

          {/* Cart section — always visible below results */}

        </div>
      </Container>

      <PosCheckoutFormDialog
        cartItems={cartItems}
        storeId={storeId ?? ''}
        branchId={branchId ?? ''}
        onSuccess={() => setCartItems([])}
      />
    </div>
  )
}

export { PosPageContentBody }
