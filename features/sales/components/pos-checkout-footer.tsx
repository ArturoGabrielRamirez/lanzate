'use client'

import { CreditCard } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { PosToolbar } from '@/features/sales/components/pos-toolbar'
import type { PosCheckoutFooterProps } from '@/features/sales/types'
import { cn } from '@/features/shadcn/utils/cn'

export function PosCheckoutFooter({ cartItems, onCheckout, onToolbarAction }: PosCheckoutFooterProps) {
  const t = useTranslations('sales.pos')
  const totalItems = cartItems.reduce((acc, item) => acc + item.quantity, 0)
  const subtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0)
  const isEmpty = cartItems.length === 0

  return (
    <div className='flex flex-col gap-4'>
      {!isEmpty && (
        <div className="flex items-center justify-between py-2">
          <span className="text-xs text-zinc-500">
            {t('subtotal')} ({totalItems} {totalItems === 1 ? t('item') : t('items')})
          </span>
          <span className="text-xs text-zinc-300 font-mono tabular-nums">
            {formatCurrency(subtotal)}
          </span>
        </div>
      )}

      <PosToolbar onAction={onToolbarAction} />

      <Button
        variant="default"
        size="default"
        disabled={isEmpty}
        onClick={onCheckout}
        startIcon={<CreditCard />}
        className={cn(
          'w-full min-h-10',
          !isEmpty && 'bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white border-0',
        )}
      >
        {isEmpty ? t('addItemsToCheckout') : `${t('checkoutCta')} ${formatCurrency(subtotal)}`}
      </Button>
    </div>
  )
}
