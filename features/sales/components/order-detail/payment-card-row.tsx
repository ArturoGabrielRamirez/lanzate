'use client';

import { useTranslations } from 'next-intl';

import { BaseCard, BaseCardHeader } from '@/features/global/components/base-card';
import { formatCurrency } from '@/features/global/utils/format-currency';
import type { PaymentCardRowProps } from '@/features/sales/types/order-detail.types';
import { paymentMethodIcon } from '@/features/sales/utils/payment-display';

export function PaymentCardRow({ payment, currency }: Omit<PaymentCardRowProps, 'isMobile'>) {
  const t = useTranslations('orders');

  const paidDate = payment.paidAt
    ? new Date(payment.paidAt).toLocaleDateString('es-AR')
    : null;

  return (
    <BaseCard
      variant="ghost"
      padding="none"
      rounded="md"
      grainy
      className="border-none!"
    >
      <BaseCardHeader
        icon={paymentMethodIcon(payment.method)}
        title={t(`paymentMethod.${payment.method}`)}
        description={
          <div className="flex flex-col gap-0.5">
            {paidDate && (
              <span className="text-xs font-mono text-muted-foreground">
                {paidDate}
              </span>
            )}
            {payment.provider && (
              <span className="text-xs text-muted-foreground">
                via {payment.provider}
              </span>
            )}
          </div>
        }
        action={
          <div className="flex flex-col gap-1.5 shrink-0 items-end justify-center h-full">
            <span className="text-xs font-bold font-mono tabular-nums text-primary">
              {formatCurrency(payment.amount, 'es-AR', currency)}
            </span>
          </div>
        }
      />
    </BaseCard>
  );
}
