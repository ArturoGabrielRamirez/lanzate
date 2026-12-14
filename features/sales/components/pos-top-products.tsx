'use client'

import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { DragScroll } from '@/features/global/components/drag-scroll/drag-scroll'
import { Typography } from '@/features/global/components/typography/typography/typography'
import { usePosTopProducts } from '@/features/sales/hooks/use-pos-top-products'
import type { PosTopProductsProps } from '@/features/sales/types/pos.types'

/**
 * The store's best sellers as a row of chips under the POS search: one click searches that
 * product. Nothing at all while there are none (a new store), so the search stays alone.
 */
function PosTopProducts({ storeId, onProductClick, enabled = true }: PosTopProductsProps) {
  const t = useTranslations('store.sales.pos')
  const { topProducts } = usePosTopProducts(storeId || null, enabled)

  if (topProducts.length === 0) return null

  return (
    <div className="flex w-full min-w-0 items-center gap-2">
      <Typography variant="eyebrow" className="shrink-0">{t('topProductsChipsLabel')}</Typography>
      <DragScroll className="flex min-w-0 gap-2 overflow-x-auto">
        {topProducts.map((product) => (
          <Button
            key={product.productId}
            variant="secondary"
            size="sm"
            tooltip={t('topProductsSoldTooltip', { count: product.totalSold })}
            onClick={() => onProductClick?.(product.productName)}
          >
            {product.productName}
          </Button>
        ))}
      </DragScroll>
    </div>
  )
}

export { PosTopProducts }
