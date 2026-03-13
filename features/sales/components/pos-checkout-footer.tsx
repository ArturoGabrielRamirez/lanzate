'use client'

import { CreditCard } from 'lucide-react'

import { Button } from '@/features/global/components/button/button'
import { cn } from '@/features/shadcn/utils/cn'
import type { CartItem } from '@/features/sales/types/pos.types'

interface PosCheckoutFooterProps {
  cartItems: CartItem[]
  onCheckout: () => void
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
  }).format(amount)
}

export function PosCheckoutFooter({ cartItems, onCheckout }: PosCheckoutFooterProps) {
  const totalItems = cartItems.reduce((acc, item) => acc + item.quantity, 0)
  const subtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0)
  const isEmpty = cartItems.length === 0

  return (
    <div className="shrink-0 border-t border-zinc-800 bg-zinc-950 px-3">
      {!isEmpty && (
        <div className="flex items-center justify-between py-2 border-b border-zinc-800/40">
          <span className="text-xs text-zinc-500">
            Subtotal ({totalItems} {totalItems === 1 ? 'ítem' : 'ítems'})
          </span>
          <span className="text-xs text-zinc-300 font-mono tabular-nums">
            {formatCurrency(subtotal)}
          </span>
        </div>
      )}

      <div className="py-3">
        <Button
          variant="default"
          size="lg"
          disabled={isEmpty}
          onClick={onCheckout}
          startIcon={<CreditCard className="w-4 h-4" />}
          className={cn(
            'w-full rounded-xl font-semibold text-sm',
            !isEmpty && 'bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white border-0',
          )}
        >
          {isEmpty ? 'Agregar ítems para cobrar' : `Cobrar ${formatCurrency(subtotal)}`}
        </Button>
      </div>
    </div>
  )
}
