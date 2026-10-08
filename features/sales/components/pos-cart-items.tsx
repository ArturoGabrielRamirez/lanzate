'use client'

import { Minus, Package, Plus, TrendingUp, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { Item } from '@/features/global/components/item/item'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { ExpiryWarningChip } from '@/features/product-expiry/components/expiry-warning-chip'
import type { PosCartItemsProps } from '@/features/sales/types'
import { cn } from '@/features/shadcn/utils/cn'

export function PosCartItems({ cartItems, selectedIndex, onSelectIndex, onIncrease, onDecrease, onRemove, showProductCost }: PosCartItemsProps) {
  const t = useTranslations('store.sales.pos')
  // Shortcuts target the selected item or fall back to the last item
  const activeIndex = selectedIndex ?? cartItems.length - 1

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
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: -16, scale: 0.97 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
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
                    <span className="w-6 text-center text-sm tabular-nums">{item.quantity}</span>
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
