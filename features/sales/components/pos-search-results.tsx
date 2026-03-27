'use client'

import { Package, Plus } from 'lucide-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { Item } from '@/features/global/components/item/item'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { PosSearchResultSkeleton } from '@/features/sales/components/pos-search-result-skeleton'
import type { PosSearchResultsProps } from '@/features/sales/types'

export function PosSearchResults({ results, isPending, onAddToCart }: PosSearchResultsProps) {
  const t = useTranslations('sales.pos')

  if (isPending) {
    return (
      <div className="w-full overflow-y-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <PosSearchResultSkeleton key={i} />
          ))}
        </div>
      </div>
    )
  }

  if (results.length === 0) {
    return (
      <div className="flex w-full items-center justify-center">
        <Item
          variant="muted"
          layout="vertical"
          icon={<Package className="size-5" />}
          label={t('searchResultsEmpty')}
          className="border-dashed! opacity-50 w-full justify-center"
        />
      </div>
    )
  }

  return (
    <div className="w-full overflow-y-auto">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {results.map((product) => {
          const lowestPrice = product.variants.length > 0
            ? Math.min(...product.variants.map((v) => v.price))
            : 0
          const thumbnail = product.images[0]?.url ?? null

          return (
            <Item
              key={product.id}
              hover="default"
              interactive
              icon={
                thumbnail ? (
                  <div className="relative size-10 shrink-0 overflow-hidden rounded-md">
                    <Image src={thumbnail} alt={product.name} fill className="object-cover" sizes="40px" />
                  </div>
                ) : (
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-zinc-800 text-zinc-500">
                    <Package className="size-4" />
                  </div>
                )
              }
              label={product.name}
              description={formatCurrency(lowestPrice)}
              suffix={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation()
                    onAddToCart(product)
                  }}
                  aria-label={t('addToCart')}
                >
                  <Plus className="size-3.5" />
                  {t('addToCart')}
                </Button>
              }
            />
          )
        })}
      </div>
    </div>
  )
}
