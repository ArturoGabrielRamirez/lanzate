'use client'

import { useCallback, useState } from 'react'

import { PosCheckoutFooter } from '@/features/sales/components/pos-checkout-footer'
import { PosEmptyState } from '@/features/sales/components/pos-empty-state'
import { PosHeader } from '@/features/sales/components/pos-header'
import { PosScanFab } from '@/features/sales/components/pos-scan-fab'
import { PosSearchBar } from '@/features/sales/components/pos-search-bar'
import { PosToolbar } from '@/features/sales/components/pos-toolbar'
import { useFullscreen } from '@/features/sales/hooks/use-fullscreen'
import type { CartItem } from '@/features/sales/types'

export function PosPageContent() {
  const [cartItems, /* setCartItems */] = useState<CartItem[]>([])
  const [searchValue, setSearchValue] = useState('')
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen()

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

  return (
    // Force dark mode for the POS regardless of user's theme preference.
    // Portal-based components (dialogs, drawers) inherit from the document root.
    <div className="dark flex flex-col h-dvh overflow-hidden bg-zinc-950 text-zinc-100">
      <PosHeader
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />

      <PosSearchBar value={searchValue} onChange={setSearchValue} />

      <PosToolbar onAction={handleToolbarAction} />

      {/* Cart area — only this region scrolls */}
      <div className="flex-1 overflow-hidden relative">
        <div className="h-full overflow-y-auto">
          {cartItems.length === 0 ? (
            <PosEmptyState />
          ) : (
            <div className="p-3">
              {/* Cart items list — rendered in a future iteration */}
            </div>
          )}
        </div>

        {/* FAB anchored to bottom-right of the cart area */}
        <div className="absolute bottom-4 right-4 z-10">
          <PosScanFab onScan={handleScan} />
        </div>
      </div>

      <PosCheckoutFooter cartItems={cartItems} onCheckout={handleCheckout} />
    </div>
  )
}
