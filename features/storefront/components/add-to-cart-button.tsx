'use client'

/**
 * AddToCartButton
 *
 * Client component rendered on the product detail page alongside the variant
 * selector. Adds the selected variant to the cart, which automatically opens
 * the cart drawer. Availability comes from the parent (one live read for all
 * the product's variants, M25), so the button and the stock line agree.
 *
 * States:
 * - No variant selected  → disabled
 * - Availability not live yet → disabled + spinner
 * - Out of stock         → disabled + "No stock" badge
 * - Cart already holds what one order can take (`maxPerOrder`: the largest
 *   single branch, since an order ships from one) → disabled + "max in cart"
 * - In stock             → enabled "Add to Cart"
 */

import { ShoppingCart, Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { StorefrontBadge } from '@/features/storefront/components/ui/storefront-badge'
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import { useCart } from '@/features/storefront/context/cart-context'
import type { AddToCartButtonProps } from '@/features/storefront/types/cart.types'
import { getStorefrontMaxPerOrder } from '@/features/storefront/utils/storefront-max-per-order'

export function AddToCartButton({ variant, availability, isLoading }: AddToCartButtonProps) {
  const { addItem, items } = useCart()
  const t = useTranslations('storefront')

  // Quantity the buyer already has for this variant in the cart, so the
  // button reflects "one more would exceed what one order can take".
  const cartQuantity = variant
    ? items.find((i) => i.variantId === variant.variantId)?.quantity ?? 0
    : 0

  const maxPerOrder = getStorefrontMaxPerOrder(availability)
  const isOutOfStock = !isLoading && maxPerOrder !== null && maxPerOrder <= 0
  const isAtMaxAvailable = !isLoading && !isOutOfStock && maxPerOrder !== null && cartQuantity + 1 > maxPerOrder

  const isDisabled = !variant || isLoading || isOutOfStock || isAtMaxAvailable

  function handleAddToCart() {
    if (!variant || isDisabled) return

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
        <StorefrontBadge variant="destructive" className="w-fit">
          {t('product.noStock')}
        </StorefrontBadge>
      )}

      {isAtMaxAvailable && (
        <StorefrontBadge variant="destructive" className="w-fit">
          {t('product.maxInCart')}
        </StorefrontBadge>
      )}

      <StorefrontButton
        onClick={handleAddToCart}
        disabled={isDisabled}
        className="w-full gap-2"
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ShoppingCart className="h-4 w-4" />
        )}
        {t('product.addToCart')}
      </StorefrontButton>
    </div>
  )
}
