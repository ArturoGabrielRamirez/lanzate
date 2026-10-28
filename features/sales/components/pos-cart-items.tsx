'use client'

import { Minus, Package, Plus, TrendingUp, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { Badge } from '@/features/global/components/badge/badge'
import { Button } from '@/features/global/components/button/button'
import { Item } from '@/features/global/components/item/item'
import { useReducedMotion } from '@/features/global/hooks/use-reduced-motion'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { ExpiryWarningChip } from '@/features/product-expiry/components/expiry-warning-chip'
import type { PosCartItemsProps } from '@/features/sales/types'
import { getExpiredCartLines } from '@/features/sales/utils/expired-cart-lines'
import { cn } from '@/features/shadcn/utils/cn'

/**
 * Odometer-style flip for the quantity number: the outgoing digit keeps
 * rotating the same way it came in (rotateX) while the new one rolls in
 * from the opposite face — direction depends on whether the quantity grew
 * or shrank. `transformPerspective` is set per-element (Framer's equivalent
 * of a `perspective` ancestor) so the rotation actually reads as 3D.
 */
function AnimatedQuantity({ quantity, prefersReducedMotion }: { quantity: number; prefersReducedMotion: boolean }) {
  // Derived-during-render comparison (React's sanctioned alternative to a
  // ref read in render) — only the sign matters, and equal values never
  // re-key, so no animation fires when nothing actually changed.
  const [prevQuantity, setPrevQuantity] = useState(quantity)
  const [direction, setDirection] = useState(1)
  if (quantity !== prevQuantity) {
    setDirection(quantity > prevQuantity ? 1 : -1)
    setPrevQuantity(quantity)
  }

  return (
    <span className="relative inline-block w-6 h-5 overflow-hidden text-center">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={quantity}
          initial={prefersReducedMotion ? false : { rotateX: direction * 90, opacity: 0 }}
          animate={{ rotateX: 0, opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { rotateX: direction * -90, opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: 'easeOut' }}
          style={{ transformPerspective: 240 }}
          className="absolute inset-0 flex items-center justify-center text-sm tabular-nums"
        >
          {quantity}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

export function PosCartItems({ cartItems, selectedIndex, onSelectIndex, onIncrease, onDecrease, onRemove, showProductCost }: PosCartItemsProps) {
  const t = useTranslations('store.sales.pos')
  const prefersReducedMotion = useReducedMotion()
  // Shortcuts target the selected item or fall back to the last item
  const activeIndex = selectedIndex ?? cartItems.length - 1
  // Micro-cascade stagger, capped so a large cart never drags the reveal
  // out past ~150ms end to end.
  const staggerDelay = (index: number) => (prefersReducedMotion ? 0 : Math.min(index, 6) * 0.025)
  const expiredCounts = new Map(getExpiredCartLines(cartItems).map((line) => [line.variantId, line.count]))

  return (
    <div className="flex flex-col gap-2 w-full">
      <AnimatePresence initial={false}>
        {cartItems.map((item, index) => {
          const isActive = index === activeIndex
          // Use event price when available, fall back to base price
          const effectiveUnitPrice = item.eventPrice ?? item.price
          const hasEventPrice = item.eventPrice !== undefined && item.eventPrice !== null

          return (
            <motion.div
              key={item.id}
              layout={!prefersReducedMotion}
              // Added items slide up into place from below; removed items slide out to the left.
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: -32, scale: 0.97 }}
              transition={{
                // Reflow (when a sibling is added/removed) stays instant and undelayed;
                // only the item's own enter/exit gets the staggered delay.
                layout: { duration: prefersReducedMotion ? 0 : 0.2, ease: 'easeOut' },
                default: { duration: prefersReducedMotion ? 0 : 0.25, ease: 'easeOut', delay: staggerDelay(index) },
              }}
              className={cn(
                selectedIndex === index ? 'ring-2 ring-primary rounded-lg' : undefined,
                item.outOfStock ? 'opacity-60' : undefined,
              )}
              onClick={() => onSelectIndex?.(index)}
            >
              <Item
                variant={item.outOfStock ? 'destructive' : 'primary'}
                hover="default"
                interactive
                icon={
                  item.imageUrl ? (
                    <div className="relative size-10 shrink-0 overflow-hidden rounded-md">
                      <Image src={item.imageUrl} alt={item.name} fill className="object-cover" sizes="40px" />
                    </div>
                  ) : (
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-zinc-800 text-zinc-500">
                      <Package className="size-4" />
                    </div>
                  )
                }
                label={
                  <span className="flex flex-col gap-0.5">
                    <span>{item.name}</span>
                    {/* Event badge — shown below item name when an event price applies */}
                    {hasEventPrice && item.activeEventName && (
                      <span className="rounded-full bg-orange-500/20 text-orange-600 px-1.5 py-0.5 text-xs font-medium w-fit">
                        {item.activeEventName}
                      </span>
                    )}
                    {/* Expiry warning chip — non-blocking, dismissible per item */}
                    {item.expiryStatus && (
                      <ExpiryWarningChip expiryStatus={item.expiryStatus} />
                    )}
                    {/* Part of the quantity comes from expired lots — confirmed at checkout (point 11) */}
                    {expiredCounts.get(item.variantId) && (
                      <Badge variant="warning" size="sm" className="w-fit">
                        {t('includesExpired', { count: expiredCounts.get(item.variantId) ?? 0 })}
                      </Badge>
                    )}
                  </span>
                }
                description={
                  item.outOfStock
                    ? t('outOfStockBadge')
                    : hasEventPrice
                      ? (
                        <span className="flex flex-col gap-0">
                          {/* Original price crossed out */}
                          <span className="text-xs line-through text-muted-foreground">
                            {formatCurrency(item.price * item.quantity)}
                          </span>
                          {/* Event price */}
                          <span className="text-sm font-medium text-primary">
                            {formatCurrency(effectiveUnitPrice * item.quantity)}
                          </span>
                        </span>
                      )
                      : formatCurrency(item.price * item.quantity)
                }
                meta={
                  showProductCost && item.cost > 0 ? (
                    <div className="flex items-center gap-1 text-emerald-500">
                      <TrendingUp className="size-3" />
                      <span className="text-xs">
                        {formatCurrency((effectiveUnitPrice - item.cost) * item.quantity)}
                      </span>
                    </div>
                  ) : undefined
                }
                suffix={
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon-sm"
                      variant="outline"
                      tooltip={t('decreaseQuantity')}
                      onClick={(e) => { e.stopPropagation(); onDecrease(item.id) }}
                      aria-label={t('decreaseQuantity')}
                      disabled={item.outOfStock}
                      shortcutKey={isActive ? '-' : undefined}
                    >
                      <Minus />
                    </Button>
                    <AnimatedQuantity quantity={item.quantity} prefersReducedMotion={prefersReducedMotion} />
                    <Button
                      size="icon-sm"
                      variant="outline"
                      tooltip={t('increaseQuantity')}
                      onClick={(e) => { e.stopPropagation(); onIncrease(item.id) }}
                      aria-label={t('increaseQuantity')}
                      disabled={item.outOfStock}
                      shortcutKey={isActive ? '+' : undefined}
                    >
                      <Plus />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="destructive"
                      tooltip={t('removeFromCart')}
                      onClick={(e) => { e.stopPropagation(); onRemove(item.id) }}
                      aria-label={t('removeFromCart')}
                      className="border-destructive"
                      shortcutKey={isActive ? 'Supr' : undefined}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                }
              />
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
