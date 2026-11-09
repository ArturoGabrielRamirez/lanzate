'use client'

/**
 * CheckoutOrderSummary
 *
 * Sidebar / sticky card that shows the buyer a live summary of their cart
 * while they fill in the checkout form. Every amount comes from `totals`,
 * computed by the checkout with the same calculator the server uses
 * (computeOrderTotals): subtotal, campaign discount, tax, shipping, total —
 * plus the chosen payment method's surcharge (surchargeForBase, point 14).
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
  totals,
  taxRate,
  shippingFlatRate,
  minimumOrderAmount,
  maximumOrderAmount,
  fulfillmentType,
  paymentMethodName,
  surchargeTotal,
}: CheckoutOrderSummaryProps) {
  const t = useTranslations('storefront.checkout')
  const { items } = useCart()

  // Shipping display: 'free' (pickup / no rate), 'charge', or 'threshold-reached'
  // (delivery with a rate, but the free-shipping threshold was met)
  const isDelivery = fulfillmentType === 'DELIVERY'
  const hasRate = !!shippingFlatRate && shippingFlatRate > 0
  let shippingDisplayState: 'free' | 'charge' | 'threshold-reached' = 'free'
  if (isDelivery && hasRate) {
    shippingDisplayState = totals.shippingTotal > 0 ? 'charge' : 'threshold-reached'
  }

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

        {/* Subtotal (list prices) */}
        <div className="flex justify-between text-sm">
          <span style={sfMutedText}>{t('orderSummary.subtotal')}</span>
          <span style={{ color: 'var(--sf-text)' }}>
            ${formatNumber(totals.subtotal, { minimumFractionDigits: 2 })}
          </span>
        </div>

        {/* Campaign discount */}
        {totals.discountTotal > 0 && (
          <div className="flex justify-between text-sm">
            <span style={sfMutedText}>{t('orderSummary.discount')}</span>
            <span style={{ color: 'var(--sf-text)' }}>
              -${formatNumber(totals.discountTotal, { minimumFractionDigits: 2 })}
            </span>
          </div>
        )}

        {/* Tax — added on products, same as the POS */}
        {taxRate > 0 && (
          <div className="flex justify-between text-sm">
            <span style={sfMutedText}>{t('orderSummary.tax', { rate: `${taxRate}%` })}</span>
            <span style={{ color: 'var(--sf-text)' }}>
              ${formatNumber(totals.taxTotal, { minimumFractionDigits: 2 })}
            </span>
          </div>
        )}

        {/* Shipping — always visible, three display states */}
        <div className="flex items-center justify-between text-sm">
          <span style={sfMutedText}>{t('orderSummary.shipping')}</span>
          <span className="flex items-center gap-1.5" style={{ color: 'var(--sf-text)' }}>
            {shippingDisplayState === 'free' && (
              <span>{t('orderSummary.shippingFree')}</span>
            )}
            {shippingDisplayState === 'charge' && (
              <span>${formatNumber(totals.shippingTotal, { minimumFractionDigits: 2 })}</span>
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

        {/* Surcharge of the chosen payment method — the server charges the same (point 14) */}
        {surchargeTotal > 0 && (
          <div className="flex justify-between text-sm">
            <span style={sfMutedText}>{t('orderSummary.surcharge')}</span>
            <span style={{ color: 'var(--sf-text)' }}>
              ${formatNumber(surchargeTotal, { minimumFractionDigits: 2 })}
            </span>
          </div>
        )}

        {/* Minimum order not reached — the confirm button is disabled meanwhile */}
        {totals.belowMinimum && minimumOrderAmount != null && (
          <p className="text-sm text-amber-600 dark:text-amber-400">
            {t('orderSummary.minimumOrder', { amount: `$${formatNumber(minimumOrderAmount, { minimumFractionDigits: 2 })}` })}
          </p>
        )}

        {/* Over the online maximum — the confirm button is disabled meanwhile */}
        {totals.aboveMaximum && maximumOrderAmount != null && (
          <p className="text-sm text-amber-600 dark:text-amber-400">
            {t('orderSummary.maximumOrder', { amount: `$${formatNumber(maximumOrderAmount, { minimumFractionDigits: 2 })}` })}
          </p>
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
          ${formatNumber(totals.total + surchargeTotal, { minimumFractionDigits: 2 })}
        </span>
      </div>
    </Card>
  )
}
