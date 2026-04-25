'use client'

import { Minus, Package, Plus, TrendingUp, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { Item } from '@/features/global/components/item/item'
import { InlineShortcut } from '@/features/global/components/keyboard-shortcuts'
import { formatCurrency } from '@/features/global/utils/format-currency'
import type { PosCartItemsProps } from '@/features/sales/types'
import { cn } from '@/features/shadcn/utils/cn'

export function PosCartItems({ cartItems, selectedIndex, onSelectIndex, onIncrease, onDecrease, onRemove, showProductCost }: PosCartItemsProps) {
  const t = useTranslations('store.sales.pos')

  return (
    <div className="flex flex-col gap-2 w-full">
      <AnimatePresence initial={false}>
        {cartItems.map((item, index) => (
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
              label={item.name}
              description={
                item.outOfStock
                  ? t('outOfStockBadge')
                  : formatCurrency(item.price * item.quantity)
              }
              meta={
                showProductCost && item.cost > 0 ? (
                  <div className="flex items-center gap-1 text-emerald-500">
                    <TrendingUp className="size-3" />
                    <span className="text-xs">
                      {formatCurrency((item.price - item.cost) * item.quantity)}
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
                  >
                    <Trash2 />
                  </Button>
                  {/* Shortcut hints: -, +, Del — only visible in always mode on desktop */}
                  <span className="hidden lg:flex items-center gap-0.5 border-l border-border/30 pl-1.5">
                    <InlineShortcut keys={['-']} className="ml-0" />
                    <InlineShortcut keys={['+']} className="ml-0" />
                    <InlineShortcut keys={['Del']} className="ml-0" />
                  </span>
                </div>
              }
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
