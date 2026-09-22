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
import { Badge } from '@/features/shadcn/components/ui/badge'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/features/shadcn/components/ui/card'
import { Separator } from '@/features/shadcn/components/ui/separator'
import type { OrderSummarySectionProps } from '@/features/storefront/types/tracking.types'

export function OrderSummarySection({ data }: OrderSummarySectionProps) {
  const t = useTranslations('storefront.orderTracking.orderSummary')

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">
            {t('title')} #{String(data.saleNumber).padStart(4, '0')}
          </CardTitle>
          {data.fulfillmentType && (
            <Badge variant="secondary">
              {data.fulfillmentType === 'PICKUP' ? t('pickup') : t('delivery')}
            </Badge>
          )}
        </div>
        {data.branchName && (
          <p className="text-sm text-muted-foreground">{data.branchName}</p>
        )}
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Line items */}
        <div className="space-y-1">
          {data.items.map((item, idx) => (
            <div key={idx} className="flex justify-between text-sm">
              <span className="text-muted-foreground">
                {item.productName} × {item.quantity}
              </span>
              <span>${formatNumber(item.lineTotal, { minimumFractionDigits: 2 })}</span>
            </div>
          ))}
        </div>

        <Separator />

        {/* Total */}
        <div className="flex justify-between font-semibold">
          <span>{t('total')}</span>
          <span>
            {data.currency} ${formatNumber(data.total, { minimumFractionDigits: 2 })}
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
