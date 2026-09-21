'use client'

/**
 * CheckoutOrderSummary
 *
 * Sidebar / sticky card that shows the buyer a live summary of their cart
 * while they fill in the checkout form. Computes grand total client-side
 * from the cart state, the selected payment method's surcharge, and the
 * applicable shipping charge (from the store's checkout settings).
 */

import { useTranslations } from 'next-intl'

import { Badge } from '@/features/global/components/badge/badge'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/features/shadcn/components/ui/card'
import { Separator } from '@/features/shadcn/components/ui/separator'
import { formatNumber } from '@/features/global/utils/format-currency'
import { useCart } from '@/features/storefront/context/cart-context'
import type { CheckoutOrderSummaryProps } from '@/features/storefront/types/checkout.types'

export function CheckoutOrderSummary({
  surchargeType,
  surchargeValue,
  shippingFlatRate,
  shippingFreeAbove,
  fulfillmentType,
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

  // Determine shipping display state and compute shipping amount
  // Three states:
  //   'free'              → PICKUP or no rate configured → show "Gratis" text
  //   'charge'            → DELIVERY + rate applies → show formatted amount
  //   'threshold-reached' → DELIVERY + subtotal >= freeAbove → show strikethrough + Badge
  const isDelivery = fulfillmentType === 'DELIVERY'
  const hasRate = !!shippingFlatRate && shippingFlatRate > 0
  const thresholdReached =
    isDelivery && hasRate && shippingFreeAbove !== null && subtotal >= shippingFreeAbove

  let shippingDisplayState: 'free' | 'charge' | 'threshold-reached' = 'free'
  let shippingAmount = 0

  if (isDelivery && hasRate) {
    if (thresholdReached) {
      shippingDisplayState = 'threshold-reached'
      shippingAmount = 0
    } else {
      shippingDisplayState = 'charge'
      shippingAmount = shippingFlatRate!
    }
  }

  const grandTotal = subtotal + surchargeAmount + shippingAmount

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
                ${formatNumber(item.unitPrice * item.quantity, { minimumFractionDigits: 2 })}
              </span>
            </div>
          ))}
        </div>

        <Separator />

        {/* Subtotal */}
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">{t('orderSummary.subtotal')}</span>
          <span>${formatNumber(subtotal, { minimumFractionDigits: 2 })}</span>
        </div>

        {/* Shipping — always visible, three display states */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{t('orderSummary.shipping')}</span>
          <span className="flex items-center gap-1.5">
            {shippingDisplayState === 'free' && (
              <span>{t('orderSummary.shippingFree')}</span>
            )}
            {shippingDisplayState === 'charge' && (
              <span>${formatNumber(shippingFlatRate!, { minimumFractionDigits: 2 })}</span>
            )}
            {shippingDisplayState === 'threshold-reached' && (
              <>
                <span className="line-through text-muted-foreground">
                  ${formatNumber(shippingFlatRate!, { minimumFractionDigits: 2 })}
                </span>
                <Badge variant="success" size="sm">
                  {t('orderSummary.shippingFree')}
                </Badge>
              </>
            )}
          </span>
        </div>

        {/* Surcharge (only when a payment method with surcharge is selected) */}
        {surchargeValue > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">{t('payment.surcharge')}</span>
            <span>
              {surchargeType === 'PERCENTAGE'
                ? `+${surchargeValue}% ($${formatNumber(surchargeAmount, { minimumFractionDigits: 2 })})`
                : `+$${formatNumber(surchargeAmount, { minimumFractionDigits: 2 })}`}
            </span>
          </div>
        )}

        <Separator />

        {/* Grand total */}
        <div className="flex justify-between font-semibold">
          <span>{t('orderSummary.total')}</span>
          <span>${formatNumber(grandTotal, { minimumFractionDigits: 2 })}</span>
        </div>
      </CardContent>
    </Card>
  )
}
