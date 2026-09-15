'use client'

import { useTranslations } from 'next-intl'
import { useCallback, useState } from 'react'
import { toast } from 'sonner'

import { resolveEffectivePriceAction } from '@/features/sale-events/actions/resolve-effective-price.action'
import type { CartItem, PosVariantResult } from '@/features/sales/types'

export function usePosCart(storeId?: string) {
  const t = useTranslations('store.sales.pos')
  const [cartItems, setCartItems] = useState<CartItem[]>([])

  const handleIncrease = useCallback((id: string) => {
    setCartItems((prev) =>
      prev.map((item) => item.id === id ? { ...item, quantity: item.quantity + 1 } : item)
    )
  }, [])

  const handleDecrease = useCallback((id: string) => {
    setCartItems((prev) => {
      const item = prev.find((i) => i.id === id)
      if (item?.quantity === 1) {
        // toast can't be called inside the updater in strict mode — schedule it synchronously before the state flush
        setTimeout(() => toast(t('removedFromCart'), { description: item.name }), 0)
      }
      return prev.map((i) => i.id === id ? { ...i, quantity: i.quantity - 1 } : i).filter((i) => i.quantity > 0)
    })
  }, [t])

  const handleRemove = useCallback((id: string) => {
    setCartItems((prev) => {
      const item = prev.find((i) => i.id === id)
      if (item) setTimeout(() => toast(t('removedFromCart'), { description: item.name }), 0)
      return prev.filter((i) => i.id !== id)
    })
  }, [t])

  const handleAddToCart = useCallback(async (variant: PosVariantResult) => {
    if (variant.totalStock <= 0) return

    const displayName = variant.variantLabel
      ? `${variant.productName} · ${variant.variantLabel}`
      : variant.productName

    // Optimistically add to cart first, then resolve event price
    setCartItems((prev) => {
      const existing = prev.find((item) => item.id === variant.variantId)
      if (existing) {
        return prev.map((item) =>
          item.id === variant.variantId ? { ...item, quantity: item.quantity + 1 } : item
        )
      }
      return [...prev, {
        id: variant.variantId,
        productId: variant.productId,
        variantId: variant.variantId,
        name: displayName,
        price: variant.price,
        cost: variant.cost,
        quantity: 1,
        imageUrl: variant.imageUrl ?? undefined,
      }]
    })
    toast.success(t('addedToCart'), { description: variant.productName })

    // Resolve event price asynchronously — update the cart item if a price is found
    if (storeId) {
      try {
        // Get current cart product IDs for COMBO_PRICE evaluation
        // We use a functional update to read the current state
        setCartItems((prev) => {
          const cartProductIds = prev.map((i) => i.productId)

          // Fire the async resolution outside the updater
          resolveEffectivePriceAction(variant.variantId, storeId, cartProductIds)
            .then((result) => {
              if (!result.hasError && result.payload) {
                const { effectivePrice, eventName } = result.payload as {
                  effectivePrice: number;
                  eventName: string;
                }
                setCartItems((items) =>
                  items.map((item) =>
                    item.id === variant.variantId
                      ? { ...item, eventPrice: effectivePrice, activeEventName: eventName }
                      : item
                  )
                )
              }
            })
            .catch(() => {
              // Price resolution failure is non-critical — item stays with base price
            })
          return prev // No change from this updater
        })
      } catch {
        // Silent — event pricing is best-effort in POS
      }
    }
  }, [storeId, t])

  return { cartItems, setCartItems, handleIncrease, handleDecrease, handleRemove, handleAddToCart }
}
