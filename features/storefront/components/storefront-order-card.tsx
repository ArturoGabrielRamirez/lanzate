/**
 * StorefrontOrderCard
 *
 * Displays a single buyer order in the my-orders list.
 * Shows: padded order number, formatted date, total with currency,
 * lifecycle status badge, "Ver pedido" link, and an optional WhatsApp button.
 *
 * WhatsApp URL construction replicates the pattern from order-tracking-client.tsx:
 * strip non-digits from phone, pad order number, encodeURIComponent for message.
 *
 * This is a server component — no client-side state needed.
 */

'use client'

import { useTranslations } from 'next-intl'

import { BaseCard, BaseCardContent } from '@/features/global/components/base-card/base-card'
import { WhatsAppIcon } from '@/features/global/components/icons/whatsapp-icon'
import { formatNumber } from '@/features/global/utils/format-currency'
import { Badge } from '@/features/shadcn/components/ui/badge'
import { Button } from '@/features/shadcn/components/ui/button'
import type { StorefrontOrderCardProps } from '@/features/storefront/types/buyer-orders.types'
import { Link } from '@/i18n/navigation'

const sfMutedText = { color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }

export function StorefrontOrderCard({ order, subdomain }: StorefrontOrderCardProps) {
  const t = useTranslations('storefront.myOrders')
  const tStatus = useTranslations('orders.buyerLifecycleStatus')
  const orderNumber = order.saleNumber.toString().padStart(4, '0')

  function getStatusLabel(status: string): string {
    try { return tStatus(status as Parameters<typeof tStatus>[0]) }
    catch { return status }
  }

  const formattedDate = new Date(order.createdAt).toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  const formattedTotal = `${order.currency} $${formatNumber(order.total, { minimumFractionDigits: 2 })}`

  // Build WhatsApp URL — replicating the pattern from order-tracking-client.tsx
  const whatsappUrl = order.branch.phone
    ? (() => {
        const phone = order.branch.phone.replace(/\D/g, '')
        const message = t('whatsappMessage', { num: orderNumber, total: formattedTotal })
        return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
      })()
    : null

  return (
    <BaseCard
      style={{
        backgroundColor: 'var(--sf-bg)',
        borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
      }}
    >
      <BaseCardContent>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          {/* Order info */}
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold" style={{ color: 'var(--sf-text)' }}>
                {t('orderNumber', { num: orderNumber })}
              </span>
              <Badge variant="secondary">
                {order.expiredUnpaid ? tStatus('EXPIRED_UNPAID') : getStatusLabel(order.lifecycleStatus)}
              </Badge>
            </div>
            <p className="text-sm" style={sfMutedText}>{formattedDate}</p>
            <p className="text-sm font-medium" style={{ color: 'var(--sf-text)' }}>
              {formattedTotal}
            </p>
            <p className="text-xs" style={sfMutedText}>{order.branch.name}</p>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2 sm:flex-shrink-0">
            {/* WhatsApp contact — only shown when the branch has a phone number */}
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-green-500/40 bg-green-500/5 px-3 py-1.5 text-xs font-medium text-green-700 transition-colors hover:bg-green-500/10 dark:text-green-400"
              >
                <WhatsAppIcon className="h-3.5 w-3.5" />
                {t('contact')}
              </a>
            )}

            {/* Ver pedido */}
            <Button
              asChild
              variant="outline"
              size="sm"
              style={{
                color: 'var(--sf-text)',
                borderColor: 'color-mix(in srgb, var(--sf-text) 20%, transparent)',
              }}
            >
              <Link href={`/s/${subdomain}/orders/${order.id}`}>
                {t('viewOrder')}
              </Link>
            </Button>
          </div>
        </div>
      </BaseCardContent>
    </BaseCard>
  )
}
