/**
 * OrderSummarySection
 *
 * Displays a structured summary of an order:
 * sale number, branch, fulfillment type, line items, and order total.
 *
 * Accepts order data as props — can be rendered as a server component on initial
 * page load. The OrderTrackingClient uses an inline client-side wrapper with the
 * same layout to handle live-polling updates.
 */

import { useTranslations } from 'next-intl'

import { formatNumber } from '@/features/global/utils/format-currency'
import { StorefrontBadge } from '@/features/storefront/components/ui/storefront-badge'
import { StorefrontCard, StorefrontCardContent, StorefrontCardHeader, StorefrontCardTitle } from '@/features/storefront/components/ui/storefront-card'
import { StorefrontSeparator } from '@/features/storefront/components/ui/storefront-separator'
import type { OrderSummarySectionProps } from '@/features/storefront/types/tracking.types'

export function OrderSummarySection({ data }: OrderSummarySectionProps) {
  const t = useTranslations('storefront.orderTracking.orderSummary')

  return (
    <StorefrontCard>
      <StorefrontCardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <StorefrontCardTitle className="text-base">
            {t('title')} #{String(data.saleNumber).padStart(4, '0')}
          </StorefrontCardTitle>
          {data.fulfillmentType && (
            <StorefrontBadge variant="secondary">
              {data.fulfillmentType === 'PICKUP' ? t('pickup') : t('delivery')}
            </StorefrontBadge>
          )}
        </div>
        {data.branchName && (
          <p className="text-sm text-muted-foreground">{data.branchName}</p>
        )}
      </StorefrontCardHeader>

      <StorefrontCardContent className="space-y-3">
        {/* Line items — list price per line, discount (and campaign) below, like the receipt */}
        <div className="space-y-1">
          {data.items.map((item, idx) => (
            <div key={idx} className="space-y-0.5">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">
                  {item.productName} × {item.quantity}
                </span>
                <span>${formatNumber(item.lineGross, { minimumFractionDigits: 2 })}</span>
              </div>
              {item.lineDiscount > 0 && (
                <div className="flex justify-between pl-3 text-xs text-muted-foreground">
                  <span>
                    {t('discount')}{item.campaignName ? ` · ${item.campaignName}` : ''}
                  </span>
                  <span>-${formatNumber(item.lineDiscount, { minimumFractionDigits: 2 })}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        <StorefrontSeparator />

        {/* Totals breakdown — subtotal − discount + tax + shipping = total */}
        <div className="space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t('subtotal')}</span>
            <span>${formatNumber(data.subtotal, { minimumFractionDigits: 2 })}</span>
          </div>
          {data.discountTotal > 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('discount')}</span>
              <span>-${formatNumber(data.discountTotal, { minimumFractionDigits: 2 })}</span>
            </div>
          )}
          {data.taxTotal > 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('tax')}</span>
              <span>${formatNumber(data.taxTotal, { minimumFractionDigits: 2 })}</span>
            </div>
          )}
          {data.shippingTotal > 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('shipping')}</span>
              <span>${formatNumber(data.shippingTotal, { minimumFractionDigits: 2 })}</span>
            </div>
          )}
          {data.surchargeTotal > 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('surcharge')}</span>
              <span>${formatNumber(data.surchargeTotal, { minimumFractionDigits: 2 })}</span>
            </div>
          )}
        </div>

        <StorefrontSeparator />

        {/* Total */}
        <div className="flex justify-between font-semibold">
          <span>{t('total')}</span>
          <span>
            {data.currency} ${formatNumber(data.total, { minimumFractionDigits: 2 })}
          </span>
        </div>
      </StorefrontCardContent>
    </StorefrontCard>
  )
}
