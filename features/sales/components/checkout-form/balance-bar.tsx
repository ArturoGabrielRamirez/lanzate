"use client"

import { Text } from '@/features/global/components/typography/text/text'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { BAR_SEGMENTS } from '@/features/sales/constants/checkout-form'
import type { BalanceBarProps } from '@/features/sales/types/checkout-form.types'
import { cn } from '@/features/shadcn/utils/cn'

export function BalanceBar({ allocatedTotal, cartTotal, shippingTotal = 0, modeAllowsPartial, modeRequiresPayment, t }: BalanceBarProps) {
  const orderTotal = cartTotal + shippingTotal
  const ratio = orderTotal > 0 ? allocatedTotal / orderTotal : 0
  const filled = Math.min(Math.round(ratio * BAR_SEGMENTS), BAR_SEGMENTS)
  const isBalanced = Math.abs(allocatedTotal - orderTotal) < 0.01
  const isOver = allocatedTotal > orderTotal + 0.01
  const remaining = orderTotal - allocatedTotal

  const segmentColor = isOver
    ? 'bg-amber-500 dark:bg-amber-400'
    : isBalanced
      ? 'bg-emerald-500 dark:bg-emerald-400'
      : modeAllowsPartial
        ? 'bg-amber-500 dark:bg-amber-400'
        : 'bg-foreground'

  const statusColor = isOver
    ? 'text-amber-600 dark:text-amber-400'
    : isBalanced
      ? 'text-emerald-600 dark:text-emerald-400'
      : modeAllowsPartial
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-destructive'

  let statusText: string
  if (isBalanced) {
    statusText = t('checkout.balanced')
  } else if (isOver) {
    statusText = `${t('checkout.change')}: ${formatCurrency(Math.abs(remaining))}`
  } else {
    statusText = `${t('checkout.remaining')}: ${formatCurrency(remaining)}`
  }

  if (!modeRequiresPayment) return null

  return (
    <div className="flex flex-col gap-1 items-end self-stretch">
      <div className="flex gap-1 w-full">
        {Array.from({ length: BAR_SEGMENTS }).map((_, i) => (
          <span
            key={i}
            className={cn(
              'inline-block h-1.5 flex-1 transition-colors duration-150',
              i < filled ? segmentColor : 'bg-border'
            )}
          />
        ))}
      </div>
      <Text size="xs" className={cn(statusColor)}>
        {statusText}
      </Text>
    </div>
  )
}
