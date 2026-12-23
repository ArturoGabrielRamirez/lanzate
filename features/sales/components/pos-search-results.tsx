'use client'

import { Package, Plus, Search } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'

import { Badge } from '@/features/global/components/badge/badge'
import { BaseCard, BaseCardContent, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card'
import { Button } from '@/features/global/components/button/button'
import { IndustrialCard } from '@/features/global/components/industrial-card'
import { Item } from '@/features/global/components/item/item'
import { InlineShortcut, ShortcutHint } from '@/features/global/components/keyboard-shortcuts'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { useReducedMotion } from '@/features/global/hooks/use-reduced-motion'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { PosSearchBar } from '@/features/sales/components/pos-search-bar'
import { PosSearchResultSkeleton } from '@/features/sales/components/pos-search-result-skeleton'
import { POS_SEARCH_SKELETON_TILES } from '@/features/sales/constants'
import type { PosSearchResultsProps } from '@/features/sales/types'
import { isPosVariantOutOfStock } from '@/features/sales/utils/is-pos-variant-out-of-stock'
import { cn } from '@/features/shadcn/utils/cn'

export function PosSearchResults({ query, onChange, onScan, results, isPending, onAddToCart, onClearSearch, selectedIndex, onSelectIndex, suggestions, showSearchBar = true }: PosSearchResultsProps) {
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

  // Center the search bar (with the idle/empty placeholder) when there's
  // nothing to show below it; once there's actual content (loading or
  // results), it settles at the top so the content has room to grow.
  const isCentered = view === 'idle' || view === 'empty'

  const stateTransition = { duration: prefersReducedMotion ? 0 : 0.22, ease: [0.2, 0, 0, 1] as const }
  const itemTransition = { duration: prefersReducedMotion ? 0 : 0.16, ease: 'easeOut' as const }
  // Layout (FLIP) transition for the search bar's center <-> top move —
  // Framer Motion animates this via transform, so it stays compositor-friendly.
  const barTransition = { duration: prefersReducedMotion ? 0 : 0.35, ease: [0.2, 0, 0, 1] as const }
  // Micro-cascade stagger for result cards, capped so a large grid never
  // drags the reveal out past ~200ms end to end.
  const staggerDelay = (index: number) => (prefersReducedMotion ? 0 : Math.min(index, 8) * 0.025)
  // As many columns as fit the results' own width (the left column, not the window): at 1024 px
  // the column is narrow and four fixed columns squeezed every card. On a phone, one row per result
  const resultsGridClassName = isMobile
    ? 'grid grid-cols-1 gap-2'
    : 'grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-2'

  return (
    <IndustrialCard
      tag={
        <span className="inline-flex items-center gap-1.5">
          <Search size={14} />
          {t('searchResultsIdleTitle')}
        </span>
      }
      rev={
        view === 'results' ? (
          <span className="inline-flex items-center gap-2">
            <span>{t('searchResultsCount', { count: results.length })}</span>
            <ShortcutHint keys={['↑', '↓', '←', '→']} label="Navegar" variant="outline" size="sm" />
            <Button variant="link" size="sm" onClick={onClearSearch} className="h-auto p-0 text-[10px] leading-none">
              {t('clearSearch')}
              <InlineShortcut keys={['Esc']} />
            </Button>
          </span>
        ) : null
      }
      headerSize="control"
      className="w-full flex-1 min-h-0"
      contentClassName={cn('gap-3 p-3 overflow-y-auto', isCentered && 'items-center justify-center')}
    >
      {showSearchBar && (
      <motion.div
        layout
        transition={barTransition}
        className={cn('sticky top-0 z-10 flex w-full flex-col gap-2 bg-card', isCentered && 'max-w-md')}
      >
        <PosSearchBar value={query} onChange={onChange} onScan={onScan} />
        {/* Shortcuts to search (the best sellers) only before typing */}
        {view === 'idle' && suggestions}
      </motion.div>
      )}

      <AnimatePresence initial={false} mode="popLayout">
        <motion.div
          key={view}
          initial={{ opacity: 0, y: 8, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.99 }}
          transition={stateTransition}
          className={cn('w-full', isCentered ? 'flex justify-center' : 'grow')}
        >
          {view === 'loading' ? (
            <div className={resultsGridClassName}>
              {Array.from({ length: POS_SEARCH_SKELETON_TILES }).map((_, i) => (
                <PosSearchResultSkeleton key={i} />
              ))}
            </div>
          ) : view === 'idle' ? (
            <Item
              variant="default"
              layout="vertical"
              grainy
              icon={<Search className="size-5" />}
              label={t('searchResultsIdleDescription')}
              rounded="md"
              size={"lg"}
              className="w-full max-w-md opacity-50 hover:opacity-100 transition-opacity"
            />
          ) : view === 'empty' ? (
            <Item
              variant="destructive"
              layout="vertical"
              icon={<Package className="size-5" />}
              label={t('searchResultsEmpty')}
              rounded="md"
              className="w-full max-w-md opacity-50 hover:opacity-100 transition-opacity"
            />
          ) : (
            <div data-pos-results-grid className={resultsGridClassName}>
              <AnimatePresence initial={false}>
                {(() => {
                  // When no explicit selection, auto-highlight the first in-stock card so the ↵ badge and ring stay in sync
                  const autoHighlightIndex = selectedIndex === null ? results.findIndex((r) => !isPosVariantOutOfStock(r)) : -1
                  return results.map((variant, index) => {
                  const isOutOfStock = isPosVariantOutOfStock(variant)
                  const isSelected = selectedIndex === index
                  const isAutoHighlighted = index === autoHighlightIndex
                  const thumb = variant.imageUrl ? (
                        <div className={cn(
                          "relative shrink-0 overflow-hidden rounded-xs",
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
                          "flex shrink-0 items-center justify-center rounded-xs bg-zinc-800 text-zinc-500",
                          isMobile ? "w-12 h-12" : "w-full aspect-video"
                        )}>
                          <Package className={cn(isMobile && "size-4")} />
                        </div>
                      )

                  return (
                    <motion.div
                      key={variant.variantId}
                      layout={!prefersReducedMotion}
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.98 }}
                      transition={{ ...itemTransition, delay: staggerDelay(index) }}
                      className={(isSelected || isAutoHighlighted) ? 'ring-2 ring-primary rounded-[4px]' : undefined}
                      onClick={() => onSelectIndex?.(index)}
                    >
                      <BaseCard
                        rounded="control"
                        padding="none"
                        size="sm"
                        grainy
                        hover={"primary"}
                        // Fills its grid cell: every card in a row as tall as the tallest. Flat, like the
                        // industrial surfaces (a hand-made trial before a global industrial card)
                        className="h-full gap-0 shadow-none transition-opacity cursor-pointer"
                        layout={isMobile ? 'row' : 'column'}
                      >
                        <BaseCardHeader
                          // On a phone the picture is the row's leading icon, next to the text
                          icon={isMobile ? thumb : undefined}
                          title={variant.productName}
                          description={
                            <span className="flex flex-col gap-0.5">
                              <span className="flex flex-wrap items-center gap-1 font-mono tabular-nums">
                                {variant.eventPrice !== undefined ? (
                                  <>
                                    <span>{formatCurrency(variant.eventPrice)}</span>
                                    <span className="line-through text-muted-foreground/60">{formatCurrency(variant.price)}</span>
                                    {variant.activeEventName && (
                                      <Badge variant="warning" size="sm">{variant.activeEventName}</Badge>
                                    )}
                                  </>
                                ) : (
                                  <span>{formatCurrency(variant.price)}</span>
                                )}
                                <span className="text-muted-foreground/60">·</span>
                              </span>
                              <span className={isOutOfStock ? 'text-destructive' : 'text-muted-foreground'}>
                                {variant.trackInventory
                                  ? t('stockAvailable', { count: variant.totalStock - (variant.expiredStock ?? 0) })
                                  : t('stockUnlimited')}
                                {/* Expired lots: sellable only after the checkout confirmation (point 11) */}
                                {(variant.expiredStock ?? 0) > 0 && (
                                  <span className="text-amber-600 dark:text-amber-400">
                                    {' · '}{t('stockExpiredExtra', { count: variant.expiredStock ?? 0 })}
                                  </span>
                                )}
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
                        {!isMobile && <BaseCardContent className="py-0">{thumb}</BaseCardContent>}
                        {/* At the bottom, so the buttons of a row line up whatever the text above */}
                        <BaseCardFooter align='end' className={isMobile ? undefined : 'mt-auto'}>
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
          )}
        </motion.div>
      </AnimatePresence>
    </IndustrialCard>
  )
}
