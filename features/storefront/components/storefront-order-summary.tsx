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

import { BaseCard, BaseCardContent } from '@/features/global/components/base-card/base-card'
import { formatNumber } from '@/features/global/utils/format-currency'
import { Badge } from '@/features/shadcn/components/ui/badge'
import type { StorefrontOrderSummaryProps } from '@/features/storefront/types/buyer-orders.types'
import { Link } from '@/i18n/navigation'

const sfMutedText = { color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }
const sfHairline = { borderColor: 'color-mix(in srgb, var(--sf-text) 10%, transparent)' }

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
    <BaseCard style={{ backgroundColor: 'var(--sf-bg)', borderRadius: 'var(--sf-radius)', borderColor: sfHairline.borderColor }}>
      <BaseCardContent className="space-y-4 py-5">
        <div>
          <h2 className="text-base font-semibold" style={{ color: 'var(--sf-text)' }}>
            {tProfile('ordersSectionTitle', { name: storeName })}
          </h2>
          {hasOrders && (
            <p className="mt-0.5 text-sm" style={sfMutedText}>
              {tProfile('activitySummary', { count: summary.orderCount, total: totalSpentLabel ?? '' })}
            </p>
          )}
        </div>

        {hasOrders ? (
          <>
            <div
              className="overflow-hidden border divide-y divide-[color-mix(in_srgb,var(--sf-text)_10%,transparent)]"
              style={{ borderColor: sfHairline.borderColor, borderRadius: 'var(--sf-radius)' }}
            >
              {summary.recentOrders.map((order) => {
                const orderNumber = order.saleNumber.toString().padStart(4, '0')
                const formattedDate = new Date(order.createdAt).toLocaleDateString('es-AR', {
                  month: 'short',
                  day: 'numeric',
                })
                const formattedTotal = `${order.currency} $${formatNumber(order.total, { minimumFractionDigits: 2 })}`

                return (
                  <Link
                    key={order.id}
                    href={`/s/${subdomain}/orders/${order.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[color-mix(in_srgb,var(--sf-text)_4%,transparent)]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium" style={{ color: 'var(--sf-text)' }}>
                          {t('orderNumber', { num: orderNumber })}
                        </span>
                        <Badge variant="secondary">{getStatusLabel(order.lifecycleStatus)}</Badge>
                      </div>
                      <p className="text-xs" style={sfMutedText}>{formattedDate}</p>
                    </div>

                    <span className="shrink-0 text-sm font-medium" style={{ color: 'var(--sf-text)' }}>
                      {formattedTotal}
                    </span>
                  </Link>
                )
              })}
            </div>

            <Link
              href={`/s/${subdomain}/my-orders`}
              className="inline-block text-sm font-medium underline-offset-4 hover:underline"
              style={{ color: 'var(--sf-primary)' }}
            >
              {tProfile('viewAllOrders', { count: summary.orderCount })}
            </Link>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-sm" style={sfMutedText}>
              {tProfile('noOrdersYet', { name: storeName })}
            </p>
            <Link
              href={`/s/${subdomain}/products`}
              className="text-sm font-medium underline-offset-4 hover:underline"
              style={{ color: 'var(--sf-primary)' }}
            >
              {tProfile('exploreProducts')}
            </Link>
          </div>
        )}
      </BaseCardContent>
    </BaseCard>
  )
}
