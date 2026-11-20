'use client'

import { CloudUpload } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import type { PosOfflineQueueBannerProps } from '@/features/sales/types/components'
import { cn } from '@/features/shadcn/utils/cn'

/**
 * POS Offline Queue Banner
 *
 * Slim bar on top of the POS (every layout: desktop, fullscreen, mobile) shown
 * only while sales charged offline are still on this device — this cashier's
 * for this store, plus those waiting for another cashier/store. Amber while
 * pending/retrying, red when any needs review. Opens the queue panel.
 */
export function PosOfflineQueueBanner({ queue, onOpen }: PosOfflineQueueBannerProps) {
  const t = useTranslations('store.sales.offline')
  // Cash registers stage 19: shift operations made without connection count too
  const operations = queue.cashShiftOperations ?? []
  const count = queue.orders.length + queue.waitingOtherOwner + operations.length
  if (count === 0) return null

  const needsReview =
    queue.orders.some((o) => o.metadata.status === 'requires_review') ||
    operations.some((o) => o.metadata.status === 'requires_review')

  return (
    <div
      role="status"
      className={cn(
        'flex items-center justify-between gap-3 rounded-md border px-3 py-1.5 text-xs shrink-0',
        needsReview
          ? 'border-destructive/40 bg-destructive/10 text-destructive'
          : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400',
      )}
    >
      <span className="flex items-center gap-2">
        <CloudUpload className="size-4 shrink-0" />
        {operations.length > 0
          ? t(needsReview ? 'bannerReviewItems' : 'bannerPendingItems', { count })
          : needsReview ? t('bannerReview', { count }) : t('bannerPending', { count })}
      </span>
      <Button type="button" variant="link" size="xs" onClick={onOpen} className="h-auto p-0 text-current!">
        {t('bannerOpen')}
      </Button>
    </div>
  )
}
