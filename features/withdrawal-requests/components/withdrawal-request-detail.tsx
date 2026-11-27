'use client'

/**
 * Withdrawal Request Detail
 *
 * What the store needs to decide on a request: who asked and what they wrote,
 * the flags that matter (late, unanswered, order not confirmed by email) and the
 * order. With no order linked it offers the buyer's other online orders found by
 * email. The answers and state changes come in the next stage.
 */

import { Link2Off, Undo2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Badge } from '@/features/global/components/badge/badge'
import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card'
import { Button } from '@/features/global/components/button/button'
import { Text } from '@/features/global/components/typography/text/text'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { formatOrderDate } from '@/features/sales/utils/format-order-date'
import { WithdrawalStatusBadge } from '@/features/withdrawal-requests/components/withdrawal-status-badge'
import type { WithdrawalOrderSummary, WithdrawalRequestDetailProps } from '@/features/withdrawal-requests/types/withdrawal-admin.types'
import { Link } from '@/i18n/navigation'

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-x-3 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{value}</dd>
    </div>
  )
}

export function WithdrawalRequestDetail({ detail, subdomain }: WithdrawalRequestDetailProps) {
  const t = useTranslations('orders.withdrawals.detail')
  const tFlags = useTranslations('orders.withdrawals.flags')

  const orderHref = (orderId: string) => `/stores/${subdomain}/orders/${orderId}` as const
  const orderNumber = (order: WithdrawalOrderSummary) => `#${String(order.saleNumber).padStart(4, '0')}`

  return (
    <div className="flex w-full flex-col gap-4">
      <BaseCard padding="none" rounded="sm">
        <BaseCardHeader
          icon={<Undo2 className="size-4 text-muted-foreground" />}
          title={<Text as="span" size="xs" mono tone="inherit" weight="bold">{detail.code}</Text>}
          description={t('receivedAt', { date: formatOrderDate(detail.createdAt) })}
          action={<WithdrawalStatusBadge status={detail.status} />}
        />
        <BaseCardContent className="space-y-3">
          {(detail.unanswered || detail.isLate || detail.orderUnpaid || detail.linkKind === 'EMAIL_MISMATCH') && (
            <div className="space-y-1">
              {detail.unanswered && (
                <Text size="xs" tone="inherit" className="flex items-start gap-2">
                  <Badge size="sm" variant="destructive">
                    {tFlags('unanswered')}
                  </Badge>
                  <span className="text-muted-foreground">{t('unansweredNote')}</span>
                </Text>
              )}
              {detail.isLate && (
                <Text size="xs" tone="inherit" className="flex items-start gap-2">
                  <Badge size="sm" variant="warning">
                    {tFlags('late')}
                  </Badge>
                  <span className="text-muted-foreground">{t('lateNote')}</span>
                </Text>
              )}
              {detail.orderUnpaid && (
                <Text size="xs" tone="inherit" className="flex items-start gap-2">
                  <Badge size="sm" variant="warning">
                    {tFlags('orderUnpaid')}
                  </Badge>
                  <span className="text-muted-foreground">{t('orderUnpaidNote')}</span>
                </Text>
              )}
              {detail.linkKind === 'EMAIL_MISMATCH' && (
                <Text size="xs" tone="inherit" className="flex items-start gap-2">
                  <Badge size="sm" variant="warning">
                    {tFlags('emailMismatch')}
                  </Badge>
                  <span className="text-muted-foreground">{t('emailMismatchNote')}</span>
                </Text>
              )}
            </div>
          )}

          <dl className="space-y-2">
            <DetailRow label={t('buyer')} value={detail.customerName} />
            <DetailRow label={t('email')} value={detail.customerEmail} />
            <DetailRow label={t('orderReference')} value={detail.orderReference ?? '—'} />
            <DetailRow label={t('comment')} value={detail.comment ?? <span className="text-muted-foreground">{t('noComment')}</span>} />
            {detail.status === 'REJECTED' && detail.rejectionReason && (
              <DetailRow label={t('rejectionReason')} value={detail.rejectionReason} />
            )}
          </dl>
        </BaseCardContent>
      </BaseCard>

      <BaseCard padding="none" rounded="sm">
        <BaseCardHeader title={<span className="text-sm font-medium">{t('orderTitle')}</span>} />
        <BaseCardContent className="space-y-3">
          {detail.order ? (
            <>
              <dl className="space-y-2">
                <DetailRow label={t('orderNumber')} value={<Text as="span" size="inherit" mono tone="inherit">{orderNumber(detail.order)}</Text>} />
                <DetailRow label={t('orderTotal')} value={formatCurrency(detail.order.total, 'es-AR', detail.order.currency)} />
                <DetailRow label={t('orderDate')} value={formatOrderDate(detail.order.createdAt)} />
                <DetailRow label={t('orderCompleted')} value={detail.order.completedAt ? formatOrderDate(detail.order.completedAt) : '—'} />
              </dl>
              <Button asChild variant="outline" size="sm">
                <Link href={orderHref(detail.order.id)}>{t('viewOrder')}</Link>
              </Button>
            </>
          ) : (
            <div className="space-y-3">
              <Text size="xs" className="flex items-start gap-2">
                <Link2Off className="mt-0.5 size-4 shrink-0" />
                {t('noOrder')}
              </Text>
              {detail.candidateOrders.length > 0 ? (
                <div className="space-y-2">
                  <Text size="sm" >
                    {t('candidatesTitle')}
                  </Text>
                  <ul className="space-y-1.5">
                    {detail.candidateOrders.map((order) => (
                      <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span>
                          <Text as="span" size="inherit" mono tone="inherit">{orderNumber(order)}</Text> · {formatOrderDate(order.createdAt)} ·{' '}
                          {formatCurrency(order.total, 'es-AR', order.currency)}
                        </span>
                        <Button asChild variant="outline" size="sm">
                          <Link href={orderHref(order.id)}>{t('viewOrder')}</Link>
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <Text size="sm" weight="normal" tone="muted">
                  {t('noCandidates')}
                </Text>
              )}
            </div>
          )}
        </BaseCardContent>
      </BaseCard>
    </div>
  )
}
