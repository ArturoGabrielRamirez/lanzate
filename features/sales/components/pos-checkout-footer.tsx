'use client'

import { CreditCard } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { Text } from '@/features/global/components/typography/text/text'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { PosToolbar } from '@/features/sales/components/pos-toolbar'
import type { PosCheckoutFooterProps } from '@/features/sales/types'
import { cn } from '@/features/shadcn/utils/cn'

export function PosCheckoutFooter({ cartItems, taxRate, onCheckout, onToolbarAction }: PosCheckoutFooterProps) {
  const t = useTranslations('store.sales.pos')
  const totalItems = cartItems.reduce((acc, item) => acc + item.quantity, 0)
  const subtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0)
  const taxAmount = subtotal * taxRate
  const total = subtotal + taxAmount
  const hasTax = taxRate > 0
  const isEmpty = cartItems.length === 0

  return (
    <div className='flex flex-col gap-4'>
      {!isEmpty && (
        <div className="flex flex-col gap-1 py-2 border-t border-border/40">
          <div className="flex items-center justify-between">
            <Text size="xs" className="text-muted-foreground">
              {t('subtotal')} ({totalItems} {totalItems === 1 ? t('item') : t('items')})
            </Text>
            <Text size="xs" className="font-mono tabular-nums text-muted-foreground">
              {formatCurrency(subtotal)}
            </Text>
          </div>
          {hasTax && (
            <div className="flex items-center justify-between">
              <Text size="xs" className="text-muted-foreground">
                {t('tax', { rate: `${(taxRate * 100).toFixed(0)}%` })}
              </Text>
              <Text size="xs" className="font-mono tabular-nums text-muted-foreground">
                {formatCurrency(taxAmount)}
              </Text>
            </div>
          )}
          <div className="flex items-center justify-between mt-1">
            <Text size="sm" weight="semibold">
              {t('total')}
            </Text>
            <Text size="lg" className="font-mono tabular-nums font-semibold">
              {formatCurrency(total)}
            </Text>
          </div>
        </div>
      )}

      <PosToolbar onAction={onToolbarAction} />

      <Button
        variant="default"
        size="default"
        disabled={isEmpty}
        onClick={onCheckout}
        startIcon={<CreditCard />}
        shortcutKey={isEmpty ? undefined : 'C'}
        className={cn(
          'w-full min-h-10',
          !isEmpty && 'bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white border-0',
        )}
      >
        {isEmpty ? t('addItemsToCheckout') : `${t('checkoutCta')} ${formatCurrency(total)}`}
      </Button>
    </div>
  )
}
