'use client'

import { useCallback, useState } from 'react'

import { Container } from '@/features/global/components/container'
import type { ProductListItem } from '@/features/products/types/product.types'
import { PosCartItems } from '@/features/sales/components/pos-cart-items'
import { PosCheckoutFooter } from '@/features/sales/components/pos-checkout-footer'
import { PosEmptyState } from '@/features/sales/components/pos-empty-state'
import { PosHeader } from '@/features/sales/components/pos-header'
import { PosScanFab } from '@/features/sales/components/pos-scan-fab'
import { PosSearchBar } from '@/features/sales/components/pos-search-bar'
import { PosSearchResults } from '@/features/sales/components/pos-search-results'
import { PosToolbar } from '@/features/sales/components/pos-toolbar'
import { useFullscreen } from '@/features/sales/hooks/use-fullscreen'
import { usePosProductSearch } from '@/features/sales/hooks/use-pos-product-search'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { CartItem } from '@/features/sales/types'

export function PosPageContent() {
  const [cartItems, setCartItems] = useState<CartItem[]>([])
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen()
  const { selectedStore } = useSelectedStore()

  const { query, setQuery, results, isPending } = usePosProductSearch(selectedStore?.id ?? null)

  const handleScan = useCallback((code: string) => {
    // Placeholder: future product lookup by barcode
    console.log('Scanned barcode:', code)
  }, [])

  const handleToolbarAction = useCallback((actionId: string) => {
    // Placeholder: future dialogs (customer, discount, hold, void)
    console.log('Toolbar action:', actionId)
  }, [])

  const handleCheckout = useCallback(() => {
    // Placeholder: future payment flow
    console.log('Checkout initiated')
  }, [])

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
    const firstVariant = product.variants[0]
    if (!firstVariant) return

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
    <div className={isFullscreen ? 'fixed inset-0 z-[200] bg-background flex flex-col pt-4' : 'contents'}>
      <Container className='grow flex pb-4' innerClassName='grow flex flex-col'>
        <div className='flex flex-col gap-4 grow'>
          <PosHeader
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
          />
          <PosSearchBar value={query} onChange={setQuery} />
          <PosToolbar onAction={handleToolbarAction} />
          {/* Cart area — only this region scrolls */}
          {/* Search results panel — visible only when there is an active query */}
          {query.length > 0 && (
            <div className="max-h-[50%] overflow-y-auto shrink-0">
              <PosSearchResults
                results={results}
                isPending={isPending}
                onAddToCart={handleAddToCart}
              />
            </div>
          )}

          {/* Cart section — always visible below results */}
          <div className="flex-1 overflow-y-auto">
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
          <PosCheckoutFooter cartItems={cartItems} onCheckout={handleCheckout} />
        </div>



      </Container>
    </div>
  )
}
