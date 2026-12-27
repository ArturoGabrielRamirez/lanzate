'use client'

/**
 * StorefrontClaimedOrdersBanner
 *
 * sf-themed counterpart to features/auth/components/claimed-orders-banner.tsx.
 * Shown at the top of /s/[subdomain]/my-orders after a successful claim
 * redirect (?claimed=N).
 */

import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import { STOREFRONT_MUTED_TEXT_STYLE } from '@/features/storefront/constants/storefront-ui.constants'

interface StorefrontClaimedOrdersBannerProps {
  claimedCount: number
}

export function StorefrontClaimedOrdersBanner({ claimedCount }: StorefrontClaimedOrdersBannerProps) {
  const t = useTranslations('storefront.myOrders.claimedOrdersBanner')
  const [dismissed, setDismissed] = useState(false)

  if (dismissed) return null

  return (
    <div
      className="relative rounded-lg border p-4 shadow-sm"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--sf-primary) 5%, var(--sf-bg))',
        borderColor: 'color-mix(in srgb, var(--sf-primary) 30%, transparent)',
      }}
    >
      <StorefrontButton
        type="button"
        variant="ghost"
        size="icon-xs"
        onClick={() => setDismissed(true)}
        aria-label={t('closeAria')}
        className="absolute right-2 top-2"
        style={STOREFRONT_MUTED_TEXT_STYLE}
      >
        <X className="size-4" />
      </StorefrontButton>

      <div className="pr-6">
        <StorefrontText size="xs" className="text-sm font-semibold">
          {t('message', { count: claimedCount })}
        </StorefrontText>
        <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}>
          {t('description')}
        </p>
      </div>
    </div>
  )
}
