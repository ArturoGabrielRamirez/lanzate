'use client'

import { useTranslations } from 'next-intl'
import { useCallback, useState } from 'react'
import { toast } from 'sonner'

import { Container } from '@/features/global/components/container'
import { translateMessageKey } from '@/features/global/utils/translate-message-key'
import type { ProductListItem } from '@/features/products/types/product.types'
import { createPosOrderAction } from '@/features/sales/actions'
import { PosCartItems } from '@/features/sales/components/pos-cart-items'
import { PosCheckoutDialog } from '@/features/sales/components/pos-checkout-dialog'
import { PosCheckoutFooter } from '@/features/sales/components/pos-checkout-footer'
import { PosEmptyState } from '@/features/sales/components/pos-empty-state'
import { PosHeader } from '@/features/sales/components/pos-header'
import { PosScanFab } from '@/features/sales/components/pos-scan-fab'
import { PosSearchBar } from '@/features/sales/components/pos-search-bar'
import { PosSearchResults } from '@/features/sales/components/pos-search-results'
import { PosToolbar } from '@/features/sales/components/pos-toolbar'
import { enqueuePendingOrder } from '@/features/sales/data/pending-orders-queue.data'
import { useFullscreen } from '@/features/sales/hooks/use-fullscreen'
import { useOfflineOrderSync } from '@/features/sales/hooks/use-offline-order-sync'
import { usePosProductSearch } from '@/features/sales/hooks/use-pos-product-search'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { CartItem } from '@/features/sales/types'

export function PosPageContent() {
  const t = useTranslations()
  useOfflineOrderSync()
  const [cartItems, setCartItems] = useState<CartItem[]>([])
  const [checkoutDialogOpen, setCheckoutDialogOpen] = useState(false)
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen()
  const { selectedStore } = useSelectedStore()
  const { selectedBranch } = useSelectedBranch()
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
    setCheckoutDialogOpen(true)
  }, [cartItems, branchId, storeId])

  const handleCheckoutConfirm = useCallback(
    (
      checkoutMode: 'PAID' | 'UNPAID',
      payments: Array<{ method: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER'; amount: number }>
    ) => {
      if (!storeId || !branchId) return

      const getOrCreatePosDeviceId = () => {
        const key = 'lanzate.pos.deviceId'
        const existing = typeof window !== 'undefined' ? window.localStorage.getItem(key) : null
        if (existing) return existing
        const created =
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(16).slice(2)}`
        window.localStorage.setItem(key, created)
        return created
      }

      const clientReferenceId =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(16).slice(2)}`

      const posDeviceId = getOrCreatePosDeviceId()

      const orderData = {
        storeId,
        branchId,
        clientReferenceId,
        posDeviceId,
        checkoutMode,
        payments: payments.length > 0 ? payments : undefined,
        items: cartItems.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
          price: item.price,
        })),
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        enqueuePendingOrder({
          id: clientReferenceId,
          orderData,
          userId: 'unknown',
          metadata: {
            timestamp: new Date().toISOString(),
            retryCount: 0,
            status: 'pending',
            error: null,
            lastAttemptAt: null,
            nextRetryAt: null,
          },
        }).catch(() => {})

        toast.success(t('sales.pos.checkoutQueued'))
        setCartItems([])
        return
      }

      const actionPromise = (async () => {
        const result = await createPosOrderAction(orderData)

        if (result.hasError) {
          const msg = translateMessageKey(
            result.message,
            t,
            t('global.errors.unexpected'),
            result.messageValues
          )
          throw new Error(msg)
        }

        return result
      })()

      toast.promise(actionPromise, {
        loading: t('sales.pos.checkoutLoading'),
        success: () => t('sales.pos.checkoutSuccess'),
        error: (err: Error) => err.message,
      })

      actionPromise
        .then(() => setCartItems([]))
        .catch(() => {})
    },
    [cartItems, branchId, storeId, t]
  )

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

      <PosCheckoutDialog
        open={checkoutDialogOpen}
        onOpenChange={setCheckoutDialogOpen}
        cartItems={cartItems}
        onConfirm={handleCheckoutConfirm}
      />
    </div>
  )
}
