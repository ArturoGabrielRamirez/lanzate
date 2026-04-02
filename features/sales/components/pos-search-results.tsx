'use client'

import { Package, Plus, Search } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { Item } from '@/features/global/components/item/item'
import { useReducedMotion } from '@/features/global/hooks/use-reduced-motion'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { PosSearchResultSkeleton } from '@/features/sales/components/pos-search-result-skeleton'
import type { PosSearchResultsProps } from '@/features/sales/types'
import { cn } from '@/features/shadcn/utils/cn'

export function PosSearchResults({ query, results, isPending, onAddToCart }: PosSearchResultsProps) {
  const t = useTranslations('sales.pos')
  const prefersReducedMotion = useReducedMotion()

  const view = isPending
    ? 'loading'
    : query.length === 0
      ? 'idle'
      : results.length === 0
        ? 'empty'
        : 'results'

  const stateTransition = { duration: prefersReducedMotion ? 0 : 0.18, ease: 'easeOut' as const }
  const itemTransition = { duration: prefersReducedMotion ? 0 : 0.16, ease: 'easeOut' as const }

  return (
    <div className="w-full grow flex">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.div
          key={view}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={stateTransition}
          className={cn("grow", view === 'empty' || view === 'idle' ? 'flex w-full items-center justify-center' : undefined)}
        >
          {view === 'loading' ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 grow">
              {Array.from({ length: 4 }).map((_, i) => (
                <PosSearchResultSkeleton key={i} />
              ))}
            </div>
          ) : view === 'idle' ? (
            <Item
              variant="default"
              layout="vertical"
              icon={<Search className="size-5" />}
              label={t('searchResultsIdleTitle')}
              description={t('searchResultsIdleDescription')}
              rounded="md"
              className="w-full opacity-50 grow h-full hover:opacity-100 transition-opacity"
            />
          ) : view === 'empty' ? (
            <Item
              variant="destructive"
              layout="vertical"
              icon={<Package className="size-5" />}
              label={t('searchResultsEmpty')}
              rounded="md"
              className="w-full opacity-50 hover:opacity-100 transition-opacity grow h-full"
            />
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
              <AnimatePresence initial={false}>
                {results.map((product) => {
                  const isOutOfStock =
                    product.variants.length === 0 ||
                    product.variants.every((variant) => variant.totalStock <= 0)
                  const lowestPrice =
                    product.variants.length > 0
                      ? Math.min(...product.variants.map((v) => v.price))
                      : 0
                  const thumbnail = product.images[0]?.url ?? null

                  return (
                    <motion.div
                      key={product.id}
                      layout={!prefersReducedMotion}
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.98 }}
                      transition={itemTransition}
                    >
                      <Item
                        className={cn(
                          'transition-opacity',
                          isOutOfStock
                            ? 'opacity-40 grayscale cursor-not-allowed'
                            : 'opacity-50 hover:opacity-100'
                        )}
                        hover={isOutOfStock ? 'none' : 'default'}
                        variant="default"
                        interactive={!isOutOfStock}
                        icon={
                          thumbnail ? (
                            <div className="relative size-10 shrink-0 overflow-hidden rounded-md">
                              <Image
                                src={thumbnail}
                                alt={product.name}
                                fill
                                className="object-cover"
                                sizes="40px"
                              />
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
                            disabled={isOutOfStock}
                            onClick={(e) => {
                              e.stopPropagation()
                              if (isOutOfStock) return
                              onAddToCart(product)
                            }}
                            aria-label={isOutOfStock ? t('outOfStock') : t('addToCart')}
                          >
                            {isOutOfStock ? (
                              t('outOfStock')
                            ) : (
                              <>
                                <Plus className="size-3.5" />
                                {t('addToCart')}
                              </>
                            )}
                          </Button>
                        }
                      />
                    </motion.div>
                  )
                })}
              </AnimatePresence>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
