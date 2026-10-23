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
  paymentMethodName,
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
      className="sticky top-20 overflow-hidden py-0"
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
          {items.map((item) => {
            const hasPromo = item.listPrice != null && item.listPrice > item.unitPrice

            return (
              <div key={item.variantId} className="flex items-start justify-between gap-2 text-sm">
                {/* Left: product name + variant, then SKU + promo badge below */}
                <div className="flex flex-col gap-0.5">
                  <span style={{ color: 'var(--sf-text)' }}>
                    {item.productName} <span className="text-xs" style={sfMutedText}>× {item.quantity}</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-xs" style={sfMutedText}>
                    {item.sku}
                    {item.eventName && (
                      <span
                        className="inline-block rounded-full px-1.5 py-0.5 text-xs font-semibold"
                        style={{
                          backgroundColor: 'color-mix(in srgb, var(--sf-primary) 15%, transparent)',
                          color: 'var(--sf-primary)',
                        }}
                      >
                        {item.eventName}
                      </span>
                    )}
                  </span>
                </div>

                {/* Right: original price, then promo price below when it applies */}
                <div className="flex shrink-0 flex-col items-end gap-0.5">
                  <span
                    className={hasPromo ? 'text-xs line-through' : 'font-medium'}
                    style={hasPromo ? sfMutedText : { color: 'var(--sf-text)' }}
                  >
                    ${formatNumber((item.listPrice ?? item.unitPrice) * item.quantity, { minimumFractionDigits: 2 })}
                  </span>
                  {hasPromo && (
                    <span className="font-medium" style={{ color: 'var(--sf-text)' }}>
                      ${formatNumber(item.unitPrice * item.quantity, { minimumFractionDigits: 2 })}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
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

        {/* Fulfillment type — shown once the buyer picks pickup or delivery */}
        {fulfillmentType && (
          <div className="flex justify-between text-sm">
            <span style={sfMutedText}>{t('orderSummary.fulfillmentMethod')}</span>
            <span style={{ color: 'var(--sf-text)' }}>
              {fulfillmentType === 'PICKUP' ? t('fulfillment.pickup') : t('fulfillment.delivery')}
            </span>
          </div>
        )}

        {/* Payment method — shown once the buyer selects one */}
        {paymentMethodName && (
          <div className="flex justify-between text-sm">
            <span style={sfMutedText}>{t('orderSummary.paymentMethod')}</span>
            <span style={{ color: 'var(--sf-text)' }}>{paymentMethodName}</span>
          </div>
        )}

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
