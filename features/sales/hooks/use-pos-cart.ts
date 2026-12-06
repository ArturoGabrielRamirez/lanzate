'use client'

import { useTranslations } from 'next-intl'
import { useCallback, useState } from 'react'
import { toast } from 'sonner'

import type { CartItem, PosVariantResult } from '@/features/sales/types'
import { isPosVariantOutOfStock } from '@/features/sales/utils/is-pos-variant-out-of-stock'

/**
 * Units the POS can sell of a cart item — Infinity while unknown or unlimited
 * (point 11); a digital product, one per sale (fase 6 of sales-digital-delivery-plan.md).
 */
function sellableUnits(item: CartItem): number {
  if (item.isDigital) return 1
  if (!item.trackInventory || item.availableStock === undefined) return Infinity
  return item.availableStock + (item.expiredStock ?? 0)
}

/** The toast when a line can't take one more: a digital product says why. */
function limitMessage(item: CartItem, t: ReturnType<typeof useTranslations>): string {
  return item.isDigital ? t('digitalOnePerSale') : t('stockLimitReached', { count: sellableUnits(item) })
}

export function usePosCart() {
  const t = useTranslations('store.sales.pos')
  const [cartItems, setCartItems] = useState<CartItem[]>([])

  const handleIncrease = useCallback((id: string) => {
    const item = cartItems.find((i) => i.id === id)
    if (item && item.quantity >= sellableUnits(item)) {
      toast.warning(limitMessage(item, t), { description: item.name })
      return
    }
    setCartItems((prev) =>
      prev.map((i) => i.id === id ? { ...i, quantity: i.quantity + 1 } : i)
    )
  }, [cartItems, t])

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

  const handleAddToCart = useCallback((variant: PosVariantResult) => {
    if (isPosVariantOutOfStock(variant)) return

    const displayName = variant.variantLabel
      ? `${variant.productName} · ${variant.variantLabel}`
      : variant.productName

    const inCart = cartItems.find((item) => item.id === variant.variantId)
    if (inCart && inCart.quantity >= sellableUnits(inCart)) {
      toast.warning(limitMessage(inCart, t), { description: displayName })
      return
    }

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
        // Campaign price from the search results; the cart preview confirms it
        eventPrice: variant.eventPrice,
        activeEventName: variant.activeEventName,
        // Sellable units from the search results; the cart availability sync refreshes them
        trackInventory: variant.trackInventory,
        // Stock saved on the device is old: unknown availability, so the line is never capped by it
        availableStock: variant.isStockFromSaved ? undefined : variant.totalStock - (variant.expiredStock ?? 0),
        expiredStock: variant.expiredStock ?? 0,
        isDigital: variant.isDigital,
      }]
    })
    toast.success(t('addedToCart'), { description: variant.productName })
  }, [cartItems, t])

  return { cartItems, setCartItems, handleIncrease, handleDecrease, handleRemove, handleAddToCart }
}
