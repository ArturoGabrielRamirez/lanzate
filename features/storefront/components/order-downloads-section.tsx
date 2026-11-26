'use client'

import { useTranslations } from 'next-intl'

import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import { StorefrontCard, StorefrontCardContent, StorefrontCardHeader, StorefrontCardTitle } from '@/features/storefront/components/ui/storefront-card'
import type { OrderDownloadsSectionProps } from '@/features/storefront/types/tracking.types'

/**
 * "Descargas" on the order page (sales-digital-delivery-plan.md, fase 6): each
 * digital product with its download button once released, or why there isn't
 * one yet (waiting for the payment) or any more (revoked). The button goes to
 * the store's download page — the same link as in the email.
 */
export function OrderDownloadsSection({ downloads }: OrderDownloadsSectionProps) {
  const t = useTranslations('storefront.orderTracking.downloads')
  if (downloads.length === 0) return null

  const muted = { color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }

  return (
    <StorefrontCard>
      <StorefrontCardHeader className="pb-3">
        <StorefrontCardTitle className="text-base">
          {t('title')}
        </StorefrontCardTitle>
      </StorefrontCardHeader>
      <StorefrontCardContent className="space-y-3">
        {downloads.map((download, index) => (
          <div key={`${download.productName}-${index}`} className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm" style={{ color: 'var(--sf-text)' }}>
              {download.productName}
            </span>
            {download.state === 'AVAILABLE' && download.url ? (
              <StorefrontButton
                asChild
                size="sm"
              >
                <a href={download.url}>{t('download')}</a>
              </StorefrontButton>
            ) : (
              <span className="text-xs" style={muted}>
                {download.state === 'PENDING' ? t('pending') : t('revoked')}
              </span>
            )}
          </div>
        ))}
      </StorefrontCardContent>
    </StorefrontCard>
  )
}
