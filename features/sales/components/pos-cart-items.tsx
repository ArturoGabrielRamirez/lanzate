'use client'

import { Package, TrendingUp, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'

import { Badge } from '@/features/global/components/badge/badge'
import { Button } from '@/features/global/components/button/button'
import { Item } from '@/features/global/components/item/item'
import { NumberStepper } from '@/features/global/components/number-stepper/number-stepper'
import { useReducedMotion } from '@/features/global/hooks/use-reduced-motion'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { ExpiryWarningChip } from '@/features/product-expiry/components/expiry-warning-chip'
import type { PosCartItemsProps } from '@/features/sales/types'
import { getExpiredCartLines } from '@/features/sales/utils/expired-cart-lines'
import { cn } from '@/features/shadcn/utils/cn'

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
                selectedIndex === index ? 'ring-2 ring-primary rounded-[4px]' : undefined,
                item.outOfStock ? 'opacity-60' : undefined,
              )}
              onClick={() => onSelectIndex?.(index)}
            >
              <Item
                variant={item.outOfStock ? 'destructive' : 'primary'}
                // 4px and mono amounts: a hand-made industrial trial before a global component
                rounded="control"
                hover="default"
                interactive
                icon={
                  item.imageUrl ? (
                    <div className="relative size-10 shrink-0 overflow-hidden rounded-xs">
                      <Image src={item.imageUrl} alt={item.name} fill className="object-cover" sizes="40px" />
                    </div>
                  ) : (
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-zinc-800 text-zinc-500">
                      <Package className="size-4" />
                    </div>
                  )
                }
                label={
                  <span className="flex flex-col gap-0.5">
                    <span>{item.name}</span>
                    {/* Event badge — shown below item name when an event price applies */}
                    {hasEventPrice && item.activeEventName && (
                      <span className="rounded-xs bg-orange-500/20 text-orange-600 px-1.5 py-0.5 text-xs font-medium w-fit">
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
                        <span className="flex flex-col gap-0 font-mono tabular-nums">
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
                      : <span className="font-mono tabular-nums">{formatCurrency(item.price * item.quantity)}</span>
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
                    {/* Pressing the stepper must not select the row, and the cart (not the stepper) owns the keyboard.
                        min 0 so that − on the last unit reaches onDecrease, which removes the line; no max so that +
                        on the stock limit reaches onIncrease, which shows the limit notice */}
                    <div onClick={(e) => e.stopPropagation()}>
                      <NumberStepper
                        readOnly
                        value={String(item.quantity)}
                        min={0}
                        disabled={item.outOfStock}
                        onValueChange={(next) => (Number(next) > item.quantity ? onIncrease(item.id) : onDecrease(item.id))}
                        aria-label={t('quantityOf', { name: item.name })}
                        decrementLabel={t('decreaseQuantity')}
                        incrementLabel={t('increaseQuantity')}
                        decrementShortcut={isActive ? '-' : undefined}
                        incrementShortcut={isActive ? '+' : undefined}
                      />
                    </div>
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
