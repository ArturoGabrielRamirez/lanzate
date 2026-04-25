'use client'

import { Minus, Package, Plus, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { Item } from '@/features/global/components/item/item'
import { formatCurrency } from '@/features/global/utils/format-currency'
import type { PosCartItemsProps } from '@/features/sales/types'

export function PosCartItems({ cartItems, selectedIndex, onSelectIndex, onIncrease, onDecrease, onRemove }: PosCartItemsProps) {
  const t = useTranslations('store.sales.pos')
  // Shortcuts target the selected item or fall back to the last item
  const activeIndex = selectedIndex ?? cartItems.length - 1

  return (
    <div className="flex flex-col gap-2 w-full">
      <AnimatePresence initial={false}>
        {cartItems.map((item, index) => {
          const isActive = index === activeIndex
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: -16, scale: 0.97 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className={selectedIndex === index ? 'ring-2 ring-primary rounded-lg' : undefined}
              onClick={() => onSelectIndex?.(index)}
            >
              <Item
                variant="primary"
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
                description={formatCurrency(item.price * item.quantity)}
                suffix={
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon-sm"
                      variant="outline"
                      tooltip={t('decreaseQuantity')}
                      onClick={(e) => { e.stopPropagation(); onDecrease(item.id) }}
                      aria-label={t('decreaseQuantity')}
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
                      shortcutKey={isActive ? 'Del' : undefined}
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
