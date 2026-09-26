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
import { Button } from '@/features/shadcn/components/ui/button'

export function ClaimedOrdersBanner({ claimedCount }: ClaimedOrdersBannerProps) {
  const t = useTranslations('storefront.myOrders.claimedOrdersBanner')
  const [dismissed, setDismissed] = useState(false)

  if (dismissed) return null

  return (
    <div className="relative rounded-lg border bg-card p-4 shadow-sm">
      {/* Dismiss button */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setDismissed(true)}
        aria-label={t('closeAria')}
        className="absolute right-2 top-2 h-7 w-7 text-muted-foreground hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </Button>

      <div className="flex flex-col gap-3 pr-8 sm:flex-row sm:items-center sm:justify-between">
        {/* Message */}
        <div className="space-y-0.5">
          <p className="text-sm font-semibold">
            {t('message', { count: claimedCount })}
          </p>
          <p className="text-xs text-muted-foreground">
            {t('description')}
          </p>
        </div>

        {/* CTA — scrolls to the order list section */}
        <Button asChild variant="outline" size="sm" className="w-full sm:w-auto sm:flex-shrink-0">
          <a href="#claimed-top">{t('viewOrders')}</a>
        </Button>
      </div>
    </div>
  )
}
