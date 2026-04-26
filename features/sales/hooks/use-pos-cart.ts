'use client'

import { useCallback, useState } from 'react'

import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import type { CartItem, PosVariantResult } from '@/features/sales/types'

export function usePosCart() {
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
  }, [t])

  return { cartItems, setCartItems, handleIncrease, handleDecrease, handleRemove, handleAddToCart }
}
