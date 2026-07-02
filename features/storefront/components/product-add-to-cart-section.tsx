'use client'

/**
 * ProductAddToCartSection
 *
 * Client component composing the variant selector and Add to Cart button
 * on the product detail page. Manages selected variant state so that
 * AddToCartButton receives the current selection.
 *
 * This wrapper keeps both ProductVariantSection (price + selector) and
 * AddToCartButton decoupled from each other while sharing selected variant.
 */

import { useState, useCallback } from 'react'

import { VariantSelector } from '@/features/products/components/variant-selector'
import type { VariantWithRelations } from '@/features/products/types/product-detail.types'
import { AddToCartButton } from '@/features/storefront/components/add-to-cart-button'
import type { AddToCartVariantProps } from '@/features/storefront/types/cart.types'

interface ProductAddToCartSectionProps {
  variants: VariantWithRelations[]
  storeId: string
  branchId: string | null
}

export function ProductAddToCartSection({
  variants,
  storeId,
  branchId,
}: ProductAddToCartSectionProps) {
  const [selectedVariant, setSelectedVariant] = useState<VariantWithRelations | undefined>(
    variants[0]
  )

  const handleVariantChange = useCallback((variant: VariantWithRelations) => {
    setSelectedVariant(variant)
  }, [])

  // Build the cart variant props from the selected variant
  const cartVariant: AddToCartVariantProps | null = selectedVariant
    ? {
        variantId: selectedVariant.id,
        productId: selectedVariant.productId,
        unitPrice: Number(selectedVariant.price),
        productName: selectedVariant.sku ?? 'Variante',
        imageUrl: null,
      }
    : null

  return (
    <>
      {/* Price display — reactive to selected variant */}
      <div className="mt-2">
        {selectedVariant ? (
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-primary">
              ${Number(selectedVariant.price).toFixed(2)}
            </span>
            {selectedVariant.promotionalPrice &&
              Number(selectedVariant.promotionalPrice) < Number(selectedVariant.price) && (
                <>
                  <span className="text-lg text-muted-foreground line-through">
                    ${Number(selectedVariant.price).toFixed(2)}
                  </span>
                  <span className="text-lg font-semibold text-red-500">
                    ${Number(selectedVariant.promotionalPrice).toFixed(2)}
                  </span>
                </>
              )}
          </div>
        ) : (
          <span className="text-3xl font-bold text-muted-foreground">Precio no disponible</span>
        )}
      </div>

      {/* Mobile variant selector */}
      <div className="lg:hidden mt-4">
        <VariantSelector variants={variants} onVariantChange={handleVariantChange} />
      </div>

      {/* Desktop variant selector */}
      <div className="hidden lg:block mt-6">
        <VariantSelector variants={variants} onVariantChange={handleVariantChange} />
      </div>

      {/* Add to Cart */}
      <div className="mt-4">
        <AddToCartButton variant={cartVariant} branchId={branchId} storeId={storeId} />
      </div>
    </>
  )
}
