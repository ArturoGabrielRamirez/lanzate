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
      <button
        onClick={() => setDismissed(true)}
        aria-label={t('closeAria')}
        className="absolute right-3 top-3 transition-opacity hover:opacity-70"
        style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}
      >
        <X className="h-4 w-4" />
      </button>

      <div className="pr-6">
        <p className="text-sm font-semibold" style={{ color: 'var(--sf-text)' }}>
          {t('message', { count: claimedCount })}
        </p>
        <p className="text-xs" style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}>
          {t('description')}
        </p>
      </div>
    </div>
  )
}
