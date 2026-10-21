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
import { formatNumber } from '@/features/global/utils/format-currency'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/features/shadcn/components/ui/card'
import { Separator } from '@/features/shadcn/components/ui/separator'
import { useCart } from '@/features/storefront/context/cart-context'
import type { CheckoutOrderSummaryProps } from '@/features/storefront/types/checkout.types'

const sfMutedText = { color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }
const sfBorder = { borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)' }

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
    <Card
      className="sticky top-4 overflow-hidden py-0"
      style={{ backgroundColor: 'var(--sf-bg)', ...sfBorder }}
    >
      <CardHeader className="border-b py-4" style={sfBorder}>
        <CardTitle className="text-base" style={{ color: 'var(--sf-text)' }}>
          {t('orderSummary.title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 py-4">
        {/* Line items */}
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.variantId} className="flex items-start justify-between gap-2 text-sm">
              <span style={sfMutedText}>
                {item.productName}{' '}
                <span className="text-xs">× {item.quantity}</span>
                {item.eventName && (
                  <span
                    className="ml-1.5 inline-block rounded-full px-1.5 py-0.5 text-xs font-semibold"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--sf-primary) 15%, transparent)',
                      color: 'var(--sf-primary)',
                    }}
                  >
                    {item.eventName}
                  </span>
                )}
              </span>
              <span className="flex shrink-0 items-baseline gap-1.5">
                {item.listPrice != null && item.listPrice > item.unitPrice && (
                  <span className="text-xs line-through" style={sfMutedText}>
                    ${formatNumber(item.listPrice * item.quantity, { minimumFractionDigits: 2 })}
                  </span>
                )}
                <span className="font-medium" style={{ color: 'var(--sf-text)' }}>
                  ${formatNumber(item.unitPrice * item.quantity, { minimumFractionDigits: 2 })}
                </span>
              </span>
            </div>
          ))}
        </div>

        <Separator style={sfBorder} />

        {/* Subtotal */}
        <div className="flex justify-between text-sm">
          <span style={sfMutedText}>{t('orderSummary.subtotal')}</span>
          <span style={{ color: 'var(--sf-text)' }}>
            ${formatNumber(subtotal, { minimumFractionDigits: 2 })}
          </span>
        </div>

        {/* Shipping — always visible, three display states */}
        <div className="flex items-center justify-between text-sm">
          <span style={sfMutedText}>{t('orderSummary.shipping')}</span>
          <span className="flex items-center gap-1.5" style={{ color: 'var(--sf-text)' }}>
            {shippingDisplayState === 'free' && (
              <span>{t('orderSummary.shippingFree')}</span>
            )}
            {shippingDisplayState === 'charge' && (
              <span>${formatNumber(shippingFlatRate!, { minimumFractionDigits: 2 })}</span>
            )}
            {shippingDisplayState === 'threshold-reached' && (
              <>
                <span className="line-through" style={sfMutedText}>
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
            <span style={sfMutedText}>{t('payment.surcharge')}</span>
            <span style={{ color: 'var(--sf-text)' }}>
              {surchargeType === 'PERCENTAGE'
                ? `+${surchargeValue}% ($${formatNumber(surchargeAmount, { minimumFractionDigits: 2 })})`
                : `+$${formatNumber(surchargeAmount, { minimumFractionDigits: 2 })}`}
            </span>
          </div>
        )}
      </CardContent>

      {/* Grand total — visually set apart as the number that matters most */}
      <div
        className="flex items-center justify-between px-6 py-4"
        style={{ backgroundColor: 'color-mix(in srgb, var(--sf-primary) 8%, transparent)' }}
      >
        <span className="font-semibold" style={{ color: 'var(--sf-text)' }}>
          {t('orderSummary.total')}
        </span>
        <span className="text-lg font-bold" style={{ color: 'var(--sf-primary)' }}>
          ${formatNumber(grandTotal, { minimumFractionDigits: 2 })}
        </span>
      </div>
    </Card>
  )
}
