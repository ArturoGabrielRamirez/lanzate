'use client'

import { Package } from 'lucide-react'
import Image from 'next/image'

import { Item } from '@/features/global/components/item/item'
import { formatCurrency } from '@/features/global/utils/format-currency'
import type { PosCartItemsProps } from '@/features/sales/types'

export function PosCartItems({ cartItems }: PosCartItemsProps) {
  return (
    <div className="flex flex-col gap-2 p-3">
      {cartItems.map((item) => (
        <Item
          key={item.id}
          hover="muted"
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
          description={`x${item.quantity}`}
          suffix={
            <span className="text-sm font-mono tabular-nums text-zinc-300">
              {formatCurrency(item.price * item.quantity)}
            </span>
          }
        />
      ))}
    </div>
  )
}
