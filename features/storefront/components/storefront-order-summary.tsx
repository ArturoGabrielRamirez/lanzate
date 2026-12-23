/**
 * StorefrontOrderSummary
 *
 * Main content of the storefront profile page — the buyer's relationship
 * with THIS store: order count, total spent, and the last 3 orders as
 * compact rows linking straight to their detail, plus a link to the full
 * history. Owns its own empty state (first-order CTA) when the buyer
 * hasn't ordered here yet.
 */

import { getTranslations } from 'next-intl/server'

import { formatNumber } from '@/features/global/utils/format-currency'
import { StorefrontBadge } from '@/features/storefront/components/ui/storefront-badge'
import { StorefrontCard, StorefrontCardContent } from '@/features/storefront/components/ui/storefront-card'
import { StorefrontLink } from '@/features/storefront/components/ui/storefront-link'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { STOREFRONT_BORDER_STYLE, STOREFRONT_PRIMARY_COLOR } from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontOrderSummaryProps } from '@/features/storefront/types/buyer-orders.types'

export async function StorefrontOrderSummary({ summary, subdomain, storeName }: StorefrontOrderSummaryProps) {
  const t = await getTranslations('storefront.myOrders')
  const tProfile = await getTranslations('storefront.profile')
  const tStatus = await getTranslations('orders.buyerLifecycleStatus')

  function getStatusLabel(status: string): string {
    try { return tStatus(status as Parameters<typeof tStatus>[0]) }
    catch { return status }
  }

  const hasOrders = summary.orderCount > 0
  const totalSpentLabel = hasOrders
    ? `${summary.recentOrders[0]?.currency ?? 'ARS'} $${formatNumber(summary.totalSpent, { minimumFractionDigits: 2 })}`
    : null

  return (
    <StorefrontCard className="gap-0 py-0">
      <StorefrontCardContent className="space-y-4 px-5 py-5">
        <div>
          <h2 className="text-base font-semibold" style={{ color: 'var(--sf-text)' }}>
            {tProfile('ordersSectionTitle', { name: storeName })}
          </h2>
          {hasOrders && (
            <StorefrontText size="xs" muted className="mt-0.5 text-sm">
              {tProfile('activitySummary', { count: summary.orderCount, total: totalSpentLabel ?? '' })}
            </StorefrontText>
          )}
        </div>

        {hasOrders ? (
          <>
            <div
              className="overflow-hidden border divide-y divide-[color-mix(in_srgb,var(--sf-text)_10%,transparent)]"
              style={{ ...STOREFRONT_BORDER_STYLE, borderRadius: 'var(--sf-radius)' }}
            >
              {summary.recentOrders.map((order) => {
                const orderNumber = order.saleNumber.toString().padStart(4, '0')
                const formattedDate = new Date(order.createdAt).toLocaleDateString('es-AR', {
                  month: 'short',
                  day: 'numeric',
                })
                const formattedTotal = `${order.currency} $${formatNumber(order.total, { minimumFractionDigits: 2 })}`

                return (
                  <StorefrontLink
                    variant="plain"
                    key={order.id}
                    href={`/s/${subdomain}/orders/${order.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[color-mix(in_srgb,var(--sf-text)_4%,transparent)]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium" style={{ color: 'var(--sf-text)' }}>
                          {t('orderNumber', { num: orderNumber })}
                        </span>
                        <StorefrontBadge variant="secondary">{getStatusLabel(order.lifecycleStatus)}</StorefrontBadge>
                      </div>
                      <StorefrontText size="xs" muted className="text-xs">{formattedDate}</StorefrontText>
                    </div>

                    <span className="shrink-0 text-sm font-medium" style={{ color: 'var(--sf-text)' }}>
                      {formattedTotal}
                    </span>
                  </StorefrontLink>
                )
              })}
            </div>

            <StorefrontLink
              href={`/s/${subdomain}/my-orders`}
              className="inline-block"
              style={{ color: STOREFRONT_PRIMARY_COLOR }}
            >
              {tProfile('viewAllOrders', { count: summary.orderCount })}
            </StorefrontLink>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <StorefrontText size="xs" muted className="text-sm">
              {tProfile('noOrdersYet', { name: storeName })}
            </StorefrontText>
            <StorefrontLink href={`/s/${subdomain}/products`} style={{ color: STOREFRONT_PRIMARY_COLOR }}>
              {tProfile('exploreProducts')}
            </StorefrontLink>
          </div>
        )}
      </StorefrontCardContent>
    </StorefrontCard>
  )
}
