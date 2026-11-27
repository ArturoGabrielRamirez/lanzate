'use client'

import { format } from 'date-fns'
import { InboxIcon, RefreshCw, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useState, useTransition } from 'react'

import { Badge } from '@/features/global/components/badge/badge'
import { Button } from '@/features/global/components/button/button'
import {
  SheetDrawer,
  SheetDrawerContent,
  SheetDrawerDescription,
  SheetDrawerHeader,
  SheetDrawerTitle,
} from '@/features/global/components/sheet-drawer/sheet-drawer'
import { Text } from '@/features/global/components/typography/text/text'
import { Typography } from '@/features/global/components/typography/typography/typography'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { getPosMpRecentPaymentsAction } from '@/features/marketplace/actions/get-pos-mp-recent-payments.action'
import { PAYMENT_STATUS_BADGE_VARIANT } from '@/features/marketplace/constants/mp-account-dashboard.constants'
import type { MpPaymentSummary } from '@/features/marketplace/types/marketplace.types'
import { LifecycleBadge, OrderRowSkeleton, PaymentBadge } from '@/features/sales/components/pos-last-orders'
import { ALL_PAYMENT_METHODS } from '@/features/sales/constants/payment-methods'
import { usePosLastOrdersDrawer } from '@/features/sales/hooks/use-pos-last-orders-drawer'
import type { PosLastOrdersDrawerProps } from '@/features/sales/types/components'
import type { PosLastOrderDrawerRow } from '@/features/sales/types/pos.types'
import { describePaymentMethods } from '@/features/sales/utils/describe-payment-methods'
import { Link } from '@/i18n/navigation'

function MpPaymentsSection({ storeId, open }: { storeId: string | null; open: boolean }) {
  const t = useTranslations('store.sales.pos.lastOrdersDrawer')
  const tStatus = useTranslations('store.marketplace.accountDashboard.paymentsTable.status')
  const [payments, setPayments] = useState<MpPaymentSummary[]>([])
  const [notConnected, setNotConnected] = useState(false)
  const [isPending, startTransition] = useTransition()

  const fetch = useCallback(() => {
    if (!storeId) return
    startTransition(async () => {
      const result = await getPosMpRecentPaymentsAction(storeId)
      if (result.hasError) {
        setNotConnected(true)
        return
      }
      setPayments(result.payload ?? [])
    })
  }, [storeId])

  useEffect(() => {
    if (!open || !storeId) return
    fetch()
  }, [storeId, open, fetch])

  if (notConnected) return null

  return (
    <div className="flex flex-col border-t border-border/40 mt-1">
      <div className="flex items-center justify-between px-4 py-2">
        <Typography as="span" variant="eyebrow" weight="semibold" className="text-xs">
          {t('mpSectionTitle')}
        </Typography>
        <Button type="button" variant="ghost" size="icon-sm" onClick={fetch} tooltip={t('refresh')}>
          <RefreshCw size={12} className={isPending ? 'animate-spin' : ''} />
        </Button>
      </div>

      {isPending && (
        <div className="flex flex-col px-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <OrderRowSkeleton key={i} />
          ))}
        </div>
      )}

      {!isPending && payments.length === 0 && (
        <Text size="caption" className="px-4 py-3">{t('mpEmpty')}</Text>
      )}

      {!isPending && payments.length > 0 && (
        <div className="flex flex-col px-4">
          {payments.slice(0, 10).map((p) => {
            const badgeVariant = PAYMENT_STATUS_BADGE_VARIANT[p.status] ?? 'outline'
            const statusKey = p.status in PAYMENT_STATUS_BADGE_VARIANT ? p.status : 'other'
            const time = format(new Date(p.date_created), 'HH:mm')
            return (
              <div key={p.id} className="flex items-center gap-2 py-2 border-b border-border/40 last:border-0">
                <span className="text-[10px] text-muted-foreground shrink-0 w-10">{time}</span>
                <div className="flex-1 min-w-0">
                  <Badge variant={badgeVariant} size="sm">
                    {tStatus(statusKey)}
                  </Badge>
                </div>
                <span className="text-xs font-semibold tabular-nums shrink-0">
                  {new Intl.NumberFormat('es-AR', { style: 'currency', currency: p.currency_id }).format(p.transaction_amount)}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}



function DrawerBody({
  storeId,
  subdomain,
  open,
  onClose,
  cashShiftId = null,
  isMobile,
}: PosLastOrdersDrawerProps & { isMobile: boolean }) {
  const t = useTranslations('store.sales.pos.lastOrdersDrawer')
  const tPos = useTranslations('store.sales.pos')
  const tMethod = useTranslations('orders.paymentMethod')
  const { orders, isPending, refresh } = usePosLastOrdersDrawer(storeId, open, cashShiftId)

  return (
    <>
      {isMobile ? (
        // Phone: the standard sheet header (centered title and description); the buttons sit at its edges
        <SheetDrawerHeader>
          <SheetDrawerTitle>{t('title')}</SheetDrawerTitle>
          <SheetDrawerDescription>{t('description')}</SheetDrawerDescription>
          <Link
            href={`/stores/${subdomain}/orders`}
            className="justify-self-center text-xs text-primary hover:text-primary/80 transition-colors"
          >
            {tPos('viewMore')}
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={refresh}
            tooltip={t('refresh')}
            aria-label={t('refresh')}
            className="absolute left-3 top-3"
          >
            <RefreshCw size={14} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            tooltip={t('close')}
            aria-label={t('close')}
            className="absolute right-3 top-3"
          >
            <X size={14} />
          </Button>
        </SheetDrawerHeader>
      ) : (
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/60">
        <span className="text-sm font-semibold">{t('title')}</span>
        <div className="flex items-center gap-3">
          <Link
            href={`/stores/${subdomain}/orders`}
            className="text-xs text-primary hover:text-primary/80 transition-colors"
          >
            {tPos('viewMore')}
          </Link>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={refresh}
              tooltip={t('refresh')}
            >
              <RefreshCw size={14} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              tooltip={t('close')}
            >
              <X size={14} />
            </Button>
          </div>
        </div>
      </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-2">
        {isPending && (
          <div className="flex flex-col">
            {Array.from({ length: 5 }).map((_, i) => (
              <OrderRowSkeleton key={i} />
            ))}
          </div>
        )}

        {!isPending && orders.length === 0 && (
          <div className="flex flex-col items-center justify-center py-10 gap-2 text-muted-foreground">
            <InboxIcon size={28} strokeWidth={1.5} />
            <Text size="xs" tone="inherit">{cashShiftId ? t('emptyShift') : t('empty')}</Text>
          </div>
        )}

        {!isPending && orders.length > 0 && (
          <div className="flex flex-col">
            {orders.map((order) => (
              <OrderRow key={order.id} order={order} tMethod={tMethod} noMethod={t('noMethod')} />
            ))}
          </div>
        )}
      </div>

      <MpPaymentsSection storeId={storeId} open={open} />
    </>
  )
}

function OrderRow({
  order,
  tMethod,
  noMethod,
}: {
  order: PosLastOrderDrawerRow
  tMethod: ReturnType<typeof useTranslations>
  noMethod: string
}) {
  const time = format(new Date(order.createdAt), 'HH:mm')
  const payments = describePaymentMethods(order.paymentMethods)
  const methodLabel =
    payments.kind === 'none'
      ? noMethod
      : payments.kind === 'mixed'
        ? tMethod('mixed', { count: payments.count })
        : payments.methods
            .map((method) =>
              order.customMethodLabels?.[method] ??
              tMethod((ALL_PAYMENT_METHODS as readonly string[]).includes(method) ? method as Parameters<typeof tMethod>[0] : 'OTHER', { defaultValue: method }))
            .join(' + ')

  return (
    <div className="flex items-center gap-2 py-2.5 border-b border-border/40 last:border-0">
      <span className="font-mono text-xs font-bold text-primary shrink-0 w-10">
        #{String(order.saleNumber).padStart(4, '0')}
      </span>

      <div className="flex flex-col min-w-0 flex-1">
        <span className="text-xs text-foreground leading-tight truncate">{methodLabel}</span>
        <span className="text-[10px] text-muted-foreground">{time}</span>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <LifecycleBadge status={order.lifecycleStatus} />
        <PaymentBadge status={order.paymentStatus} />
      </div>

      <span className="text-xs font-semibold tabular-nums shrink-0">
        {formatCurrency(order.total, order.currency)}
      </span>
    </div>
  )
}

export function PosLastOrdersDrawer({ storeId, subdomain, open, onClose, cashShiftId = null }: PosLastOrdersDrawerProps) {
  const t = useTranslations('store.sales.pos.lastOrdersDrawer')
  const isMobile = useIsMobile()

  return (
    <SheetDrawer open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <SheetDrawerContent
        side="right"
        hideCloseButton
        className={isMobile ? undefined : 'w-96 p-0 flex flex-col'}
      >
        {/* Desktop: the visible header is the panel's own bar; this one is only for screen readers */}
        {!isMobile && (
          <SheetDrawerHeader className="sr-only">
            <SheetDrawerTitle>{t('title')}</SheetDrawerTitle>
            <SheetDrawerDescription>{t('description')}</SheetDrawerDescription>
          </SheetDrawerHeader>
        )}
        <div className={isMobile ? 'flex flex-col max-h-[80dvh]' : 'flex flex-col flex-1 min-h-0'}>
          <DrawerBody storeId={storeId} subdomain={subdomain} open={open} onClose={onClose} cashShiftId={cashShiftId} isMobile={isMobile} />
        </div>
      </SheetDrawerContent>
    </SheetDrawer>
  )
}
