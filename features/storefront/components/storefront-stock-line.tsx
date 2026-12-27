'use client'

/**
 * Storefront Stock Line
 *
 * The product page's stock line under the variant selector (M25): "N
 * disponibles", "Solo quedan N unidades" or "Sin stock", from the units summed
 * across branches. When one order can't take all of them (they're spread over
 * branches and an order ships from one), a second line says how many fit in
 * one order, so the "Add to cart" cap isn't a surprise.
 */

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useTranslations } from 'next-intl'

import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import type { StorefrontStockLineProps } from '@/features/storefront/types/storefront-availability.types'

export function StorefrontStockLine({ variantId, availability }: StorefrontStockLineProps) {
  const t = useTranslations('storefront.variantSelector')
  const prefersReducedMotion = useReducedMotion()

  if (!availability.tracked) return null

  const { total, maxPerOrder, lowStockThreshold } = availability
  const isOut = total === 0
  const isLow = !isOut && total <= lowStockThreshold

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={`${variantId}:${total}:${maxPerOrder}`}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.15 }}
        className="mt-3 text-sm"
      >
        <p style={{ color: isOut ? '#dc2626' : isLow ? '#d97706' : '#16a34a' }}>
          {isOut
            ? t('outOfStock')
            : isLow
              ? t('lowStock', { quantity: total })
              : t('inStock', { quantity: total })}
        </p>
        {!isOut && maxPerOrder < total && (
          <StorefrontText size="xs" muted className="text-xs">
            {t('perOrderLimit', { quantity: maxPerOrder })}
          </StorefrontText>
        )}
      </motion.div>
    </AnimatePresence>
  )
}
