'use client'

import { PodiumIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { ShoppingBag } from 'lucide-react'
import { useTranslations } from 'next-intl'


import { IndustrialCard } from '@/features/global/components/industrial-card'
import { Item } from '@/features/global/components/item/item'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/features/global/components/tooltip/tooltip'
import { ProductThumb } from '@/features/sales/components/product-thumb'
import { POS_TOP_PRODUCTS_GRID_SIZE } from '@/features/sales/constants/pos'
import { usePosTopProducts } from '@/features/sales/hooks/use-pos-top-products'
import type { PosTopProduct, PosTopProductsProps } from '@/features/sales/types/pos.types'
import { Link } from '@/i18n/navigation'

function PosTopProducts({ storeId, subdomain, onProductClick, enabled = true }: PosTopProductsProps) {
  const t = useTranslations('store.sales.pos')
  const { topProducts } = usePosTopProducts(storeId || null, enabled)

  const slots: (PosTopProduct | null)[] = [
    ...topProducts,
    ...Array(Math.max(0, POS_TOP_PRODUCTS_GRID_SIZE - topProducts.length)).fill(null),
  ]

  return (
    <IndustrialCard
      tag={
        <span className="inline-flex items-center gap-1.5">
          <HugeiconsIcon icon={PodiumIcon} size={14} />
          {t('topProductsPlaceholderTitle')}
        </span>
      }
      rev={
        <Link
          href={`/stores/${subdomain}/products`}
          className="text-primary hover:text-primary/80 transition-colors"
        >
          {t('viewMore')}
        </Link>
      }
      className="w-full"
      contentClassName="p-3"
    >
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 grow">
        <TooltipProvider>
          {slots.map((product, i) =>
            product ? (
              <Item
                key={product.productId}
                layout="vertical"
                size="sm"
                rounded={"sm"}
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
    </IndustrialCard>
  )
}

export { PosTopProducts }
