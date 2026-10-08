'use client'

import { Package, Plus, Search } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'

import { Badge } from '@/features/global/components/badge/badge'
import { BaseCard, BaseCardContent, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card'
import { Button } from '@/features/global/components/button/button'
import { Item } from '@/features/global/components/item/item'
import { InlineShortcut, ShortcutHint } from '@/features/global/components/keyboard-shortcuts'
import { Title } from '@/features/global/components/typography/title/title'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { useReducedMotion } from '@/features/global/hooks/use-reduced-motion'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { PosSearchResultSkeleton } from '@/features/sales/components/pos-search-result-skeleton'
import type { PosSearchResultsProps } from '@/features/sales/types'
import { cn } from '@/features/shadcn/utils/cn'

export function PosSearchResults({ query, results, isPending, onAddToCart, onClearSearch, selectedIndex, onSelectIndex }: PosSearchResultsProps) {
  const isMobile = useIsMobile()
  const t = useTranslations('store.sales.pos')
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
              grainy
              icon={<Search className="size-5" />}
              label={t('searchResultsIdleTitle')}
              description={t('searchResultsIdleDescription')}
              rounded="md"
              size={"lg"}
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
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Title size="xs" className='text-muted-foreground'>{t('searchResultsCount', { count: results.length })}</Title>
                  <ShortcutHint keys={['↑', '↓', '←', '→']} label="Navegar" variant="outline" size="sm" />
                </div>
                <Button variant="link" size="sm" onClick={onClearSearch}>
                  {t('clearSearch')}
                  <InlineShortcut keys={['Esc']} />
                </Button>
              </div>
              <div data-pos-results-grid className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                <AnimatePresence initial={false}>
                  {(() => {
                    // When no explicit selection, auto-highlight the first in-stock card so the ↵ badge and ring stay in sync
                    const autoHighlightIndex = selectedIndex === null ? results.findIndex((r) => r.totalStock > 0) : -1
                    return results.map((variant, index) => {
                    const isOutOfStock = variant.totalStock <= 0
                    const isSelected = selectedIndex === index
                    const isAutoHighlighted = index === autoHighlightIndex

                    return (
                      <motion.div
                        key={variant.variantId}
                        layout={!prefersReducedMotion}
                        initial={{ opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.98 }}
                        transition={itemTransition}
                        className={(isSelected || isAutoHighlighted) ? 'ring-2 ring-primary rounded-md' : undefined}
                        onClick={() => onSelectIndex?.(index)}
                      >
                        <BaseCard
                          rounded="md"
                          padding="none"
                          size="sm"
                          grainy
                          hover={"primary"}
                          className="gap-0 transition-opacity cursor-pointer"
                          layout={isMobile ? 'row' : 'column'}
                          divided={isMobile}
                        >
                          <BaseCardHeader
                            title={variant.productName}
                            description={
                              <span className="flex flex-col gap-0.5">
                                <span className="flex gap-1">
                                  {variant.promotionalPrice != null ? (
                                    <>
                                      <span>{formatCurrency(variant.promotionalPrice)}</span>
                                      <span className="line-through text-destructive/50!">{formatCurrency(variant.price)}</span>
                                    </>
                                  ) : (
                                    <span>{formatCurrency(variant.price)}</span>
                                  )}
                                  <span className="text-muted-foreground/60">·</span>
                                </span>
                                <span className={isOutOfStock ? 'text-destructive' : 'text-muted-foreground'}>
                                  {t('stockAvailable', { count: variant.totalStock })}
                                </span>
                                {variant.variantLabel && (
                                  <span className="text-xs text-muted-foreground/70">{variant.variantLabel}</span>
                                )}
                              </span>
                            }
                            action={isOutOfStock ? (
                              <Badge variant="default" size="sm" tooltip={t('outOfStock')}>{t('outOfStock')}</Badge>
                            ) : undefined}
                          />
                          <BaseCardContent className={isMobile ? 'shrink-0 p-2 order-first' : 'py-0'}>
                            {variant.imageUrl ? (
                              <div className={cn(
                                "relative shrink-0 overflow-hidden rounded-md",
                                isMobile ? "w-12 h-12" : "w-full aspect-video"
                              )}>
                                <Image
                                  src={variant.imageUrl}
                                  alt={variant.productName}
                                  fill
                                  className="object-cover"
                                />
                              </div>
                            ) : (
                              <div className={cn(
                                "flex shrink-0 items-center justify-center rounded-md bg-zinc-800 text-zinc-500",
                                isMobile ? "w-12 h-12" : "w-full aspect-video"
                              )}>
                                <Package className={cn(isMobile && "size-4")} />
                              </div>
                            )}
                          </BaseCardContent>
                          <BaseCardFooter align='end'>
                            <Button
                              size={isMobile ? "icon-sm" : "sm"}
                              variant="default"
                              disabled={isOutOfStock}
                              tooltip={isOutOfStock ? t('outOfStock') : t('addToCart')}
                              onClick={(e) => {
                                e.stopPropagation()
                                if (isOutOfStock) return
                                onAddToCart(variant)
                              }}
                              aria-label={isOutOfStock ? t('outOfStock') : t('addToCart')}
                              shortcutKey={
                                !isMobile && !isOutOfStock && (isSelected || isAutoHighlighted)
                                  ? '↵'
                                  : undefined
                              }
                            >
                              <Plus className="size-3.5" />
                              {!isMobile && t('addToCart')}
                            </Button>
                          </BaseCardFooter>
                        </BaseCard>
                      </motion.div>
                    )
                  })
                  })()}
                </AnimatePresence>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
