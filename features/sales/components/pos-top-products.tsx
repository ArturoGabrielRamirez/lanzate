'use client'

import { PodiumIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useTranslations } from 'next-intl'

import { BaseSurface } from '@/features/global/components/base-surface/base-surface'
import { Item } from '@/features/global/components/item/item'
import { Title } from '@/features/global/components/typography/title/title'
import { ProductThumb } from '@/features/sales/components/product-thumb'
import { POS_TOP_PRODUCTS_GRID_SIZE } from '@/features/sales/constants/pos'
import { usePosTopProducts } from '@/features/sales/hooks/use-pos-top-products'
import type { PosTopProduct, PosTopProductsProps } from '@/features/sales/types/pos.types'

function PosTopProducts({ storeId, onProductClick }: PosTopProductsProps) {
  const t = useTranslations('store.sales.pos')
  const { topProducts } = usePosTopProducts(storeId || null)

  const slots: (PosTopProduct | null)[] = [
    ...topProducts,
    ...Array(Math.max(0, POS_TOP_PRODUCTS_GRID_SIZE - topProducts.length)).fill(null),
  ]

  return (
    <BaseSurface padding="md" rounded="lg" className="flex flex-col gap-3 w-full">
      <div className="flex items-center gap-2">
        <HugeiconsIcon icon={PodiumIcon} size={16} className="text-muted-foreground" />
        <Title size="xs" className="text-muted-foreground">
          {t('topProductsPlaceholderTitle')}
        </Title>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {slots.map((product, i) =>
          product ? (
            <Item
              key={product.productId}
              layout="vertical"
              size="sm"
              interactive={!!onProductClick}
              icon={<ProductThumb imageUrl={product.imageUrl} name={product.productName} />}
              label={product.productName}
              description={`${product.totalSold} ${t('topProductsSoldLabel')}`}
              onClick={() => onProductClick?.(product.productName)}
            />
          ) : (
            <Item
              key={`empty-${i}`}
              layout="vertical"
              size="sm"
              variant="muted"
              className="border-dashed! opacity-40"
            />
          )
        )}
      </div>
    </BaseSurface>
  )
}

export { PosTopProducts }
