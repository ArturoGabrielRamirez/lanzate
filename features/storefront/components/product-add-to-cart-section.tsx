'use client'

/**
 * ProductAddToCartSection
 *
 * Client component composing the variant selector and Add to Cart button
 * on the product detail page. Manages selected variant state so that
 * AddToCartButton receives the current selection.
 *
 * This wrapper keeps both the variant selector (and the price that follows it)
 * and AddToCartButton decoupled from each other while sharing selected variant.
 *
 * When a variant has an activeEventPrice, the event price is displayed
 * in the primary color and the original price is shown with line-through.
 *
 * Stock (M25): the page arrives with the server's availability per variant
 * and one live read replaces it on mount; the stock line and the button both
 * read that, so they always agree.
 */

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useTranslations } from 'next-intl'
import { useState, useCallback, useMemo } from 'react'

import { formatNumber } from '@/features/global/utils/format-currency'
import { AddToCartButton } from '@/features/storefront/components/add-to-cart-button'
import { StorefrontLikeButton } from '@/features/storefront/components/storefront-like-button'
import { StorefrontStockLine } from '@/features/storefront/components/storefront-stock-line'
import { StorefrontVariantSelector } from '@/features/storefront/components/storefront-variant-selector'
import { STOREFRONT_MUTED_TEXT_STYLE } from '@/features/storefront/constants/storefront-ui.constants'
import { useStorefrontTaxRate } from '@/features/storefront/context/storefront-context'
import { useLiveStorefrontAvailability } from '@/features/storefront/hooks/use-live-storefront-availability'
import type { AddToCartVariantProps, ProductAddToCartSectionProps } from '@/features/storefront/types/cart.types'
import type { StorefrontVariant } from '@/features/storefront/types/storefront.types'

export function ProductAddToCartSection({
  variants,
  productName,
  subdomain,
  initialVariantId,
  likeCounts,
}: ProductAddToCartSectionProps) {
  const t = useTranslations('storefront.product')
  // Catalog prices exclude tax; it is added at checkout (same as the POS)
  const taxRate = useStorefrontTaxRate()
  const prefersReducedMotion = useReducedMotion()

  const [selectedVariant, setSelectedVariant] = useState<StorefrontVariant | undefined>(
    () => (initialVariantId ? variants.find((v) => v.id === initialVariantId) ?? variants[0] : variants[0])
  )

  const handleVariantChange = useCallback((variant: StorefrontVariant) => {
    setSelectedVariant(variant)
  }, [])

  const variantIds = useMemo(() => variants.map((v) => v.id), [variants])
  const initialAvailability = useMemo(
    () => Object.fromEntries(variants.map((v) => [v.id, v.availability])),
    [variants],
  )
  const { availability, isLoading: isAvailabilityLoading } = useLiveStorefrontAvailability(
    subdomain,
    variantIds,
    initialAvailability,
  )
  const selectedAvailability = selectedVariant ? availability[selectedVariant.id] ?? selectedVariant.availability : null

  // Build the cart variant props from the selected variant.
  // Cart line-item name is "Product name" plus the variant's attribute
  // values (e.g. "Remera - Rojo / XL") so the checkout summary shows what
  // the buyer picked instead of the internal SKU.
  const variantLabel = selectedVariant?.attributeValues?.length
    ? selectedVariant.attributeValues.map((av) => av.value).join(' / ')
    : null

  const cartVariant: AddToCartVariantProps | null = selectedVariant
    ? {
        variantId: selectedVariant.id,
        productId: selectedVariant.productId,
        unitPrice: selectedVariant.activeEventPrice ?? Number(selectedVariant.price),
        listPrice: Number(selectedVariant.price),
        productName: variantLabel ? `${productName} - ${variantLabel}` : productName,
        sku: selectedVariant.sku,
        imageUrl: null,
      }
    : null

  const hasEventPrice =
    selectedVariant?.activeEventPrice != null

  const basePrice = selectedVariant ? Number(selectedVariant.price) : null

  return (
    <>
      {/* Price display — reactive to selected variant — and its own heart: each variant is liked on its own */}
      <div className="mt-2 flex items-start justify-between gap-3">
        <div className="min-w-0">
        <AnimatePresence mode="wait">
        {selectedVariant ? (
          <motion.div
            key={selectedVariant.id}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="flex flex-col gap-1"
          >
            {/* Event price shown over the struck-through regular price */}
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
                    style={STOREFRONT_MUTED_TEXT_STYLE}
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
              <span className="text-3xl font-bold" style={{ color: 'var(--sf-primary)' }}>
                ${formatNumber(Number(selectedVariant.price), { minimumFractionDigits: 2 })}
              </span>
            )}
            {taxRate > 0 && (
              <span className="text-xs" style={STOREFRONT_MUTED_TEXT_STYLE}>
                {t('plusTax')}
              </span>
            )}
          </motion.div>
        ) : (
          <span
            className="text-3xl font-bold"
            style={STOREFRONT_MUTED_TEXT_STYLE}
          >
            {t('priceNotAvailable')}
          </span>
        )}
        </AnimatePresence>
        </div>
        {selectedVariant && (
          <StorefrontLikeButton
            kind="variant"
            variantId={selectedVariant.id}
            initialCount={likeCounts?.[selectedVariant.id] ?? 0}
            className="shrink-0"
          />
        )}
      </div>

      {/* Mobile variant selector */}
      <div className="lg:hidden mt-4">
        <StorefrontVariantSelector variants={variants} onVariantChange={handleVariantChange} initialVariantId={initialVariantId} />
      </div>

      {/* Desktop variant selector */}
      <div className="hidden lg:block mt-6">
        <StorefrontVariantSelector variants={variants} onVariantChange={handleVariantChange} initialVariantId={initialVariantId} />
      </div>

      {selectedVariant && selectedAvailability && (
        <StorefrontStockLine variantId={selectedVariant.id} availability={selectedAvailability} />
      )}

      {/* Add to Cart */}
      <div className="mt-4">
        <AddToCartButton variant={cartVariant} availability={selectedAvailability} isLoading={isAvailabilityLoading} />
      </div>
    </>
  )
}
