'use client'

/**
 * ClaimedOrdersBanner
 *
 * Dismissible success banner shown at the top of /profile/my-orders after a
 * successful claim redirect (?claimed=N).
 *
 * Behavior:
 * - Dismissed via local useState only — no localStorage, no URL manipulation.
 * - When dismissed, renders null (removed from DOM).
 * - "Ver pedidos" anchor scrolls to the #orders-list section.
 *
 * Pattern adapted from PostCheckoutBanner.
 */

import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import type { ClaimedOrdersBannerProps } from '@/features/auth/types/components'
import { Button } from '@/features/global/components/button/button'
import { Text } from '@/features/global/components/typography/text/text'

export function ClaimedOrdersBanner({ claimedCount }: ClaimedOrdersBannerProps) {
  const t = useTranslations('storefront.myOrders.claimedOrdersBanner')
  const [dismissed, setDismissed] = useState(false)

  if (dismissed) return null

  return (
    <div className="relative rounded-lg border bg-card p-4 shadow-sm">
      {/* Dismiss button */}
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => setDismissed(true)}
        aria-label={t('closeAria')}
        className="absolute right-2 top-2"
      >
        <X />
      </Button>

      <div className="flex flex-col gap-3 pr-8 sm:flex-row sm:items-center sm:justify-between">
        {/* Message */}
        <div className="space-y-0.5">
          <Text size="xs" tone="inherit" weight="semibold">
            {t('message', { count: claimedCount })}
          </Text>
          <Text size="caption">
            {t('description')}
          </Text>
        </div>

        {/* CTA — scrolls to the order list section */}
        <Button asChild variant="outline" size="sm" className="w-full sm:w-auto sm:flex-shrink-0">
          <a href="#claimed-top">{t('viewOrders')}</a>
        </Button>
      </div>
    </div>
  )
}
