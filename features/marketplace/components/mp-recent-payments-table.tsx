import { useTranslations } from 'next-intl';

import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card';
import { Badge } from '@/features/shadcn/components/ui/badge';
import type { MpPaymentSummary } from '@/features/marketplace/types/marketplace.types';

import type { BadgeProps } from '@/features/shadcn/components/ui/badge';

type BadgeVariant = BadgeProps['variant'];

const PAYMENT_STATUS_BADGE_VARIANT: Record<string, BadgeVariant> = {
  approved: 'default',
  pending: 'secondary',
  in_process: 'secondary',
  rejected: 'destructive',
  cancelled: 'destructive',
};

interface MpRecentPaymentsTableProps {
  payments: MpPaymentSummary[];
}

export function MpRecentPaymentsTable({ payments }: MpRecentPaymentsTableProps) {
  const t = useTranslations('store.marketplace.accountDashboard.paymentsTable');

  return (
    <BaseCard variant="default" rounded="md">
      <BaseCardHeader title={t('title')} />
      <BaseCardContent>
        {payments.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">{t('empty')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground text-left">
                  <th className="pb-2 pr-3 font-medium">{t('columns.date')}</th>
                  <th className="pb-2 pr-3 font-medium text-right">{t('columns.amount')}</th>
                  <th className="pb-2 pr-3 font-medium">{t('columns.status')}</th>
                  <th className="pb-2 pr-3 font-medium hidden sm:table-cell">{t('columns.type')}</th>
                  <th className="pb-2 font-medium hidden md:table-cell">{t('columns.payer')}</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => {
                  const badgeVariant = PAYMENT_STATUS_BADGE_VARIANT[payment.status] ?? 'outline';
                  const statusKey = payment.status in PAYMENT_STATUS_BADGE_VARIANT
                    ? payment.status
                    : 'other';
                  const typeKey = ['credit_card', 'debit_card', 'account_money', 'ticket', 'bank_transfer'].includes(payment.payment_type_id)
                    ? payment.payment_type_id
                    : 'other';

                  return (
                    <tr key={payment.id} className="border-b border-border/50 last:border-0">
                      <td className="py-2.5 pr-3 text-muted-foreground">
                        {new Date(payment.date_created).toLocaleDateString('es-AR')}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-right">
                        {new Intl.NumberFormat('es-AR', { style: 'currency', currency: payment.currency_id }).format(payment.transaction_amount)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge variant={badgeVariant} className="text-xs">
                          {t(`status.${statusKey}`)}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground hidden sm:table-cell">
                        {t(`paymentType.${typeKey}`)}
                      </td>
                      <td className="py-2.5 text-muted-foreground hidden md:table-cell">
                        <span className="block max-w-[140px] truncate">
                          {payment.payer?.email ?? '—'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </BaseCardContent>
    </BaseCard>
  );
}
