'use client'

import { Eye, Undo2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Badge } from '@/features/global/components/badge/badge'
import { BaseCardContent, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card'
import { IndustrialTableRow } from '@/features/global/components/industrial-table'
import { RowActions } from '@/features/global/components/row-actions/row-actions'
import { formatDisplayDateTime } from '@/features/global/utils/format-display-date'
import { WithdrawalStatusBadge } from '@/features/withdrawal-requests/components/withdrawal-status-badge'
import { WITHDRAWAL_ROW_GRID_CLASSNAME } from '@/features/withdrawal-requests/constants/withdrawal-admin.constants'
import type { WithdrawalRequestRowProps } from '@/features/withdrawal-requests/types/withdrawal-admin.types'
import { Link } from '@/i18n/navigation'

/**
 * One withdrawal request: its code and who asked; the order (from xl; below, in
 * the description); the state with the flags that need attention (late,
 * unanswered, order not confirmed); and when it arrived. The one action (view) goes through the
 * shared RowActions.
 */
export function WithdrawalRequestRow({ request, subdomain }: WithdrawalRequestRowProps) {
  const t = useTranslations('orders.withdrawals')
  const tActions = useTranslations('global.actions')
  const detailHref = `/stores/${subdomain}/orders/withdrawals/${request.id}` as const
  const orderLabel = request.orderNumber === null ? null : `#${String(request.orderNumber).padStart(4, '0')}`

  return (
    <IndustrialTableRow gridClassName={WITHDRAWAL_ROW_GRID_CLASSNAME}>
      <BaseCardHeader
        icon={<Undo2 className="size-4 text-muted-foreground" />}
        title={
          <Link href={detailHref} className="font-mono text-sm font-bold hover:underline underline-offset-2">
            {request.code}
          </Link>
        }
        description={
          <>
            <span className="block truncate text-xs text-muted-foreground">
              {request.customerName} · {request.customerEmail}
            </span>
            {/* Below xl the order column is hidden: keep the order readable here */}
            <span className="block truncate text-xs text-muted-foreground xl:hidden">
              {orderLabel ? t('orderShort', { order: orderLabel }) : t('noOrder')}
            </span>
          </>
        }
      />

      <BaseCardContent className="hidden items-center justify-center xl:flex">
        {orderLabel && request.orderId ? (
          <Link href={`/stores/${subdomain}/orders/${request.orderId}`} className="font-mono text-sm hover:underline underline-offset-2">
            {orderLabel}
          </Link>
        ) : (
          <span className="text-xs text-muted-foreground">{t('noOrder')}</span>
        )}
      </BaseCardContent>

      <BaseCardContent className="flex flex-wrap items-center justify-center gap-1">
        <WithdrawalStatusBadge status={request.status} />
        {request.unanswered && (
          <Badge size="sm" variant="destructive">
            {t('flags.unanswered')}
          </Badge>
        )}
        {request.isLate && (
          <Badge size="sm" variant="warning">
            {t('flags.late')}
          </Badge>
        )}
        {request.orderUnpaid && (
          <Badge size="sm" variant="warning">
            {t('flags.orderUnpaid')}
          </Badge>
        )}
        {request.linkKind === 'EMAIL_MISMATCH' && (
          <Badge size="sm" variant="warning">
            {t('flags.emailMismatch')}
          </Badge>
        )}
      </BaseCardContent>

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <span className="text-xs tabular-nums">{formatDisplayDateTime(request.createdAt)}</span>
      </BaseCardContent>

      <BaseCardFooter align="center">
        <RowActions
          menuTitle={t('moreActions')}
          menuDescription={`${request.code} · ${request.customerName}`}
          actions={[
            { key: 'view', kind: 'view', label: tActions('viewDetails'), icon: <Eye />, href: detailHref },
          ]}
        />
      </BaseCardFooter>
    </IndustrialTableRow>
  )
}
