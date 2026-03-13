'use client'

import { CreditCard } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { formatCurrency } from '@/features/global/utils/format-currency'
import type { PosCheckoutFooterProps } from '@/features/sales/types'
import { cn } from '@/features/shadcn/utils/cn'

export function PosCheckoutFooter({ cartItems, onCheckout }: PosCheckoutFooterProps) {
  const t = useTranslations('sales.pos')
  const totalItems = cartItems.reduce((acc, item) => acc + item.quantity, 0)
  const subtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0)
  const isEmpty = cartItems.length === 0

  return (
    <div className="shrink-0 border-t border-zinc-800 bg-zinc-950 px-3">
      {!isEmpty && (
        <div className="flex items-center justify-between py-2 border-b border-zinc-800/40">
          <span className="text-xs text-zinc-500">
            {t('subtotal')} ({totalItems} {totalItems === 1 ? t('item') : t('items')})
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
          {isEmpty ? t('addItemsToCheckout') : `${t('checkout')} ${formatCurrency(subtotal)}`}
        </Button>
      </div>
    </div>
  )
}
