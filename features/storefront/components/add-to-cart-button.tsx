'use client'

/**
 * AddToCartButton
 *
 * Client component rendered on the product detail page alongside the variant
 * selector. Checks live stock availability and adds the selected variant to
 * the cart, which automatically opens the cart drawer.
 *
 * States:
 * - No variant selected  → disabled
 * - Loading availability → disabled + spinner
 * - Out of stock         → disabled + "No stock" badge
 * - Cart already holds the max available for this variant → disabled +
 *   "max in cart" badge (reuses the `available` value already fetched above,
 *   no extra request)
 * - In stock             → enabled "Add to Cart"
 */

import { ShoppingCart, Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useTransition } from 'react'
import { useState } from 'react'

import { Badge } from '@/features/shadcn/components/ui/badge'
import { Button } from '@/features/shadcn/components/ui/button'
import { useCart } from '@/features/storefront/context/cart-context'
import { getVariantAvailabilityAction } from '@/features/storefront/orders/actions/get-variant-availability.action'
import type { AddToCartButtonProps } from '@/features/storefront/types/cart.types'

export function AddToCartButton({ variant, branchId, storeId: _storeId }: AddToCartButtonProps) {
  const { addItem, items } = useCart()
  const t = useTranslations('storefront')
  const [available, setAvailable] = useState<number | null>(null)
  const [isPending, startTransition] = useTransition()
  // Track the last fetched variantId to avoid stale responses
  const lastVariantRef = useRef<string | null>(null)

  useEffect(() => {
    if (!variant || !branchId) {
      setAvailable(null)
      return
    }

    lastVariantRef.current = variant.variantId

    startTransition(async () => {
      const result = await getVariantAvailabilityAction({
        variantId: variant.variantId,
        branchId,
      })

      // Ignore response if variant changed while request was in-flight
      if (lastVariantRef.current !== variant.variantId) return

      if (!result.hasError && result.payload) {
        setAvailable(result.payload.available)
      } else {
        // On error, assume available to avoid blocking checkout
        setAvailable(9999)
      }
    })
  }, [variant?.variantId, branchId])

  // Quantity the buyer already has for this variant in the cart, so the
  // button reflects "one more would exceed availability" rather than just
  // the raw `available` number.
  const cartQuantity = variant
    ? items.find((i) => i.variantId === variant.variantId)?.quantity ?? 0
    : 0

  const isOutOfStock = available !== null && available <= 0 && !isPending
  const isAtMaxAvailable =
    !isOutOfStock && available !== null && cartQuantity + 1 > available && !isPending

  const isDisabled = !variant || !branchId || isPending || isOutOfStock || isAtMaxAvailable

  function handleAddToCart() {
    if (!variant || !branchId || isDisabled) return

    addItem({
      variantId: variant.variantId,
      productId: variant.productId,
      unitPrice: variant.unitPrice,
      listPrice: variant.listPrice,
      productName: variant.productName,
      sku: variant.sku,
      imageUrl: variant.imageUrl,
      quantity: 1,
    })
  }

  return (
    <div className="flex flex-col gap-2">
      {isOutOfStock && (
        <Badge variant="destructive" className="w-fit">
          {t('product.noStock')}
        </Badge>
      )}

      {isAtMaxAvailable && (
        <Badge variant="destructive" className="w-fit">
          {t('product.maxInCart')}
        </Badge>
      )}

      <Button
        onClick={handleAddToCart}
        disabled={isDisabled}
        className="w-full gap-2"
        style={!isDisabled ? { backgroundColor: 'var(--sf-primary)' } : undefined}
      >
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ShoppingCart className="h-4 w-4" />
        )}
        {t('product.addToCart')}
      </Button>
    </div>
  )
}
