'use client'

import { useTranslations } from 'next-intl'

import { Badge } from '@/features/global/components/badge/badge'
import { ORDER_LIFECYCLE_BADGE_VARIANTS, ORDER_PAYMENT_BADGE_VARIANTS } from '@/features/sales/constants/pos'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'

/*
 * Pieces of the "Últimas ventas" rows, shared by the drawer (`PosLastOrdersDrawer`). The widget
 * that used to sit under the search is gone: the drawer, opened from the context bar, is the list.
 */

export function LifecycleBadge({ status }: { status: string }) {
  const t = useTranslations('orders.lifecycleStatus')
  return (
    <Badge variant={ORDER_LIFECYCLE_BADGE_VARIANTS[status] ?? 'muted'} size="sm" className="shrink-0">
      {t(status as Parameters<typeof t>[0], { defaultValue: status })}
    </Badge>
  )
}

export function PaymentBadge({ status }: { status: string }) {
  const t = useTranslations('orders.paymentStatus')
  return (
    <Badge variant={ORDER_PAYMENT_BADGE_VARIANTS[status] ?? 'muted'} size="sm" className="shrink-0">
      {t(status as Parameters<typeof t>[0], { defaultValue: status })}
    </Badge>
  )
}

export function OrderRowSkeleton() {
  return (
    <div className="flex items-center gap-2 py-2.5 border-b border-border/40 last:border-0">
      <Skeleton className="h-3 w-9 rounded shrink-0" />
      <div className="flex flex-col gap-1 flex-1 min-w-0">
        <Skeleton className="h-2.5 w-24 rounded" />
        <Skeleton className="h-2 w-12 rounded" />
      </div>
      <Skeleton className="h-4 w-14 rounded-full shrink-0" />
      <div className="flex flex-col items-end gap-1 shrink-0">
        <Skeleton className="h-3 w-10 rounded" />
        <Skeleton className="h-2 w-8 rounded" />
      </div>
    </div>
  )
}
