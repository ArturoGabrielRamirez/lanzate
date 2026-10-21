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
 *
 * When a variant has an activeEventPrice, the event price is displayed
 * in the primary color and the original price is shown with line-through.
 */

import { useTranslations } from 'next-intl'
import { useState, useCallback } from 'react'

import { formatNumber } from '@/features/global/utils/format-currency'
import { VariantSelector } from '@/features/products/components/variant-selector'
import type { VariantWithRelations } from '@/features/products/types/product-detail.types'
import { AddToCartButton } from '@/features/storefront/components/add-to-cart-button'
import type { AddToCartVariantProps, ProductAddToCartSectionProps } from '@/features/storefront/types/cart.types'

export function ProductAddToCartSection({
  variants,
  storeId,
  branchId,
}: ProductAddToCartSectionProps) {
  const t = useTranslations('storefront.product')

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
        unitPrice: selectedVariant.activeEventPrice ?? Number(selectedVariant.price),
        listPrice: Number(selectedVariant.price),
        productName: selectedVariant.sku ?? t('variantFallbackName'),
        imageUrl: null,
      }
    : null

  const hasEventPrice =
    selectedVariant?.activeEventPrice != null

  const basePrice = selectedVariant ? Number(selectedVariant.price) : null

  return (
    <>
      {/* Price display — reactive to selected variant */}
      <div className="mt-2">
        {selectedVariant ? (
          <div className="flex flex-col gap-1">
            {/* Event price takes priority over promotional price */}
            {hasEventPrice ? (
              <div className="flex items-baseline gap-2">
                {/* Event badge */}
                {selectedVariant.activeEventName && (
                  <span className="rounded-full bg-orange-500 px-2 py-0.5 text-xs font-semibold text-white">
                    {t('promoBadge', { name: selectedVariant.activeEventName })}
                  </span>
                )}
                <div className="flex items-baseline gap-2">
                  {/* Original price crossed out */}
                  <span
                    className="text-lg line-through"
                    style={{ color: 'color-mix(in srgb, var(--sf-text) 55%, transparent)' }}
                    aria-label={t('originalPrice', { price: `$${formatNumber(basePrice!, { minimumFractionDigits: 2 })}` })}
                  >
                    ${formatNumber(basePrice!, { minimumFractionDigits: 2 })}
                  </span>
                  {/* Event price */}
                  <span className="text-3xl font-bold" style={{ color: 'var(--sf-primary)' }}>
                    ${formatNumber(selectedVariant.activeEventPrice!, { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold" style={{ color: 'var(--sf-primary)' }}>
                  ${formatNumber(Number(selectedVariant.price), { minimumFractionDigits: 2 })}
                </span>
                {selectedVariant.promotionalPrice &&
                  Number(selectedVariant.promotionalPrice) < Number(selectedVariant.price) && (
                    <>
                      <span
                        className="text-lg line-through"
                        style={{ color: 'color-mix(in srgb, var(--sf-text) 55%, transparent)' }}
                      >
                        ${formatNumber(Number(selectedVariant.price), { minimumFractionDigits: 2 })}
                      </span>
                      <span className="text-lg font-semibold text-red-500">
                        ${formatNumber(Number(selectedVariant.promotionalPrice), { minimumFractionDigits: 2 })}
                      </span>
                    </>
                  )}
              </div>
            )}
          </div>
        ) : (
          <span
            className="text-3xl font-bold"
            style={{ color: 'color-mix(in srgb, var(--sf-text) 55%, transparent)' }}
          >
            {t('priceNotAvailable')}
          </span>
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
