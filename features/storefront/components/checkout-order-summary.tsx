'use client'

/**
 * CheckoutOrderSummary
 *
 * Sidebar / sticky card that shows the buyer a live summary of their cart
 * while they fill in the checkout form. Computes grand total client-side
 * from the cart state and the selected payment method's surcharge.
 */

import { useTranslations } from 'next-intl'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/features/shadcn/components/ui/card'
import { Separator } from '@/features/shadcn/components/ui/separator'
import { useCart } from '@/features/storefront/context/cart-context'
import type { CheckoutOrderSummaryProps } from '@/features/storefront/types/checkout.types'

export function CheckoutOrderSummary({
  surchargeType,
  surchargeValue,
}: CheckoutOrderSummaryProps) {
  const t = useTranslations('storefront.checkout')
  const { items } = useCart()

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)

  // Compute surcharge amount
  let surchargeAmount = 0
  if (surchargeType === 'PERCENTAGE') {
    surchargeAmount = subtotal * (surchargeValue / 100)
  } else if (surchargeType === 'FIXED') {
    surchargeAmount = surchargeValue
  }

  const grandTotal = subtotal + surchargeAmount

  return (
    <Card className="sticky top-4">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{t('orderSummary.title')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Line items */}
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.variantId} className="flex items-start justify-between gap-2 text-sm">
              <span className="text-muted-foreground">
                {item.productName}{' '}
                <span className="text-xs">× {item.quantity}</span>
              </span>
              <span className="shrink-0 font-medium">
                ${(item.unitPrice * item.quantity).toFixed(2)}
              </span>
            </div>
          ))}
        </div>

        <Separator />

        {/* Subtotal */}
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">{t('orderSummary.subtotal')}</span>
          <span>${subtotal.toFixed(2)}</span>
        </div>

        {/* Surcharge (only when a payment method with surcharge is selected) */}
        {surchargeValue > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">{t('payment.surcharge')}</span>
            <span>
              {surchargeType === 'PERCENTAGE'
                ? `+${surchargeValue}% ($${surchargeAmount.toFixed(2)})`
                : `+$${surchargeAmount.toFixed(2)}`}
            </span>
          </div>
        )}

        <Separator />

        {/* Grand total */}
        <div className="flex justify-between font-semibold">
          <span>{t('orderSummary.total')}</span>
          <span>${grandTotal.toFixed(2)}</span>
        </div>
      </CardContent>
    </Card>
  )
}
