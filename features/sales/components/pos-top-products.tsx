'use client'

import { PodiumIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { ShoppingBag } from 'lucide-react'
import { useTranslations } from 'next-intl'


import { BaseSurface } from '@/features/global/components/base-surface/base-surface'
import { Item } from '@/features/global/components/item/item'
import { Title } from '@/features/global/components/typography/title/title'
import { ProductThumb } from '@/features/sales/components/product-thumb'
import { POS_TOP_PRODUCTS_GRID_SIZE } from '@/features/sales/constants/pos'
import { usePosTopProducts } from '@/features/sales/hooks/use-pos-top-products'
import type { PosTopProduct, PosTopProductsProps } from '@/features/sales/types/pos.types'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/features/shadcn/components/ui/tooltip'
import { Link } from '@/i18n/navigation'

function PosTopProducts({ storeId, subdomain, onProductClick }: PosTopProductsProps) {
  const t = useTranslations('store.sales.pos')
  const { topProducts } = usePosTopProducts(storeId || null)

  const slots: (PosTopProduct | null)[] = [
    ...topProducts,
    ...Array(Math.max(0, POS_TOP_PRODUCTS_GRID_SIZE - topProducts.length)).fill(null),
  ]

  return (
    <BaseSurface padding="md" rounded="md" className="flex flex-col gap-3 w-full" grainy>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <HugeiconsIcon icon={PodiumIcon} size={16} className="text-muted-foreground" />
          <Title size="xs" className="text-muted-foreground">
            {t('topProductsPlaceholderTitle')}
          </Title>
        </div>
        <Link
          href={`/stores/${subdomain}/products`}
          className="text-xs text-primary hover:text-primary/80 transition-colors shrink-0"
        >
          {t('viewMore')}
        </Link>
      </div>
      <div className="grid grid-cols-4 gap-2">
        <TooltipProvider>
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
              <Tooltip key={`empty-${i}`}>
                <TooltipTrigger asChild>
                  <Item
                    layout="vertical"
                    size="sm"
                    grainy
                    variant="outline"
                    icon={<ShoppingBag className="size-4 text-muted-foreground/50" />}
                    label={t('topProductsEmptySlotLabel')}
                    className="border-dashed! opacity-40 cursor-default"
                  />
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  {t('topProductsEmptySlotTooltip')}
                </TooltipContent>
              </Tooltip>
            )
          )}
        </TooltipProvider>
      </div>
    </BaseSurface>
  )
}

export { PosTopProducts }
