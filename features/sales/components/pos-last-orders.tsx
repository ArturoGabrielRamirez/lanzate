'use client'

import { ReceiptText, RefreshCw } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'

import { Badge } from '@/features/global/components/badge/badge'
import { BaseSurface } from '@/features/global/components/base-surface/base-surface'
import { Button } from '@/features/global/components/button/button'
import { Title } from '@/features/global/components/typography/title/title'
import { POS_LAST_ORDERS_COUNT } from '@/features/sales/constants/pos'
import { usePosLastOrders } from '@/features/sales/hooks/use-pos-last-orders'
import type { PosLastOrder, PosLastOrdersProps } from '@/features/sales/types/pos.types'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'
import { cn } from '@/features/shadcn/utils/cn'
import { Link } from '@/i18n/navigation'

function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatTimeAgo(isoString: string, locale: string): string {
  const diffMs = Date.now() - new Date(isoString).getTime()
  const diffMin = Math.floor(diffMs / 60_000)
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  if (diffMin < 1) return rtf.format(0, 'minute')
  if (diffMin < 60) return rtf.format(-diffMin, 'minute')
  const diffH = Math.floor(diffMin / 60)
  if (diffH < 24) return rtf.format(-diffH, 'hour')
  return rtf.format(-Math.floor(diffH / 24), 'day')
}

export function LifecycleBadge({ status }: { status: string }) {
  const t = useTranslations('orders.lifecycleStatus')
  const colorMap: Record<string, string> = {
    OPEN: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
    COMPLETED: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
    CANCELLED: 'bg-destructive/10 text-destructive border-destructive/20',
    QUOTE: 'bg-muted text-muted-foreground border-border',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-semibold shrink-0',
        colorMap[status] ?? colorMap.QUOTE
      )}
    >
      {t(status as Parameters<typeof t>[0], { defaultValue: status })}
    </span>
  )
}

export function PaymentBadge({ status }: { status: string }) {
  const t = useTranslations('orders.paymentStatus')
  const variantMap: Record<string, 'default' | 'destructive' | 'secondary' | 'outline'> = {
    PAID: 'default',
    UNPAID: 'destructive',
    PARTIALLY_PAID: 'secondary',
    PARTIALLY_REFUNDED: 'secondary',
    REFUNDED: 'outline',
  }
  return (
    <Badge variant={variantMap[status] ?? 'outline'} size="sm">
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

function PosLastOrderRow({ order, subdomain }: { order: PosLastOrder; subdomain: string }) {
  const locale = useLocale()
  const tRow = useTranslations('orders.cardRow')

  return (
    <div className="flex items-center gap-2 py-2.5 border-b border-border/40 last:border-0">
      <Link
        href={`/stores/${subdomain}/orders/${order.id}`}
        className="font-mono text-xs font-bold text-primary hover:text-primary/80 transition-colors shrink-0 w-9"
      >
        #{String(order.saleNumber).padStart(4, '0')}
      </Link>

      <div className="flex flex-col min-w-0 flex-1">
        <span className="truncate text-xs text-foreground leading-tight">
          {order.customerName ?? tRow('unknownCustomer')}
        </span>
        <span className="text-[10px] text-muted-foreground">
          {order.itemCount} {order.itemCount === 1 ? tRow('item') : tRow('items')}
        </span>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <LifecycleBadge status={order.lifecycleStatus} />
        <PaymentBadge status={order.paymentStatus} />
      </div>

      <div className="flex flex-col items-end shrink-0">
        <span className="text-xs font-semibold text-foreground">
          {formatCurrency(order.total, order.currency)}
        </span>
        <span className="text-[10px] text-muted-foreground">
          {formatTimeAgo(order.createdAt, locale)}
        </span>
      </div>
    </div>
  )
}

function PosLastOrders({ storeId, subdomain }: PosLastOrdersProps) {
  const t = useTranslations('store.sales.pos')
  const { lastOrders, isPending, refresh } = usePosLastOrders(storeId || null)

  return (
    <BaseSurface padding="md" rounded="lg" className="flex flex-col gap-3 w-full" grainy>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ReceiptText size={16} className="text-muted-foreground shrink-0" />
          <Title size="xs" className="text-muted-foreground">
            {t('lastOrdersPlaceholderTitle')}
          </Title>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={refresh}
            tooltip={t('lastOrdersDrawer.refresh')}
            className="text-muted-foreground hover:text-foreground"
          >
            <RefreshCw size={12} className={isPending ? 'animate-spin' : ''} />
          </Button>
          <Link
            href={`/stores/${subdomain}/orders`}
            className="text-xs text-primary hover:text-primary/80 transition-colors"
          >
            {t('viewMore')}
          </Link>
        </div>
      </div>

      {isPending ? (
        <div className="flex flex-col">
          {Array(POS_LAST_ORDERS_COUNT).fill(null).map((_, i) => (
            <OrderRowSkeleton key={i} />
          ))}
        </div>
      ) : lastOrders.length === 0 ? (
        <div className="flex items-center justify-center py-4">
          <span className="text-xs text-muted-foreground text-center">
            {t('lastOrdersPlaceholderDescription')}
          </span>
        </div>
      ) : (
        <div className="flex flex-col">
          {lastOrders.map((order) => (
            <PosLastOrderRow key={order.id} order={order} subdomain={subdomain} />
          ))}
        </div>
      )}
    </BaseSurface>
  )
}

export { PosLastOrders }
