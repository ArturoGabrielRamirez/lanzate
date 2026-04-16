'use client';

import { ArrowLeftRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { BaseCard, BaseCardHeader } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { ChangePaymentMethodDialog } from '@/features/sales/components/order-detail/change-payment-method-dialog';
import type { PaymentCardRowProps } from '@/features/sales/types/order-detail.types';
import { paymentMethodIcon } from '@/features/sales/utils/payment-display';

export function PaymentCardRow({
  payment,
  currency,
  orderId,
  orderLifecycleStatus,
}: Omit<PaymentCardRowProps, 'isMobile'>) {
  const t = useTranslations('orders');
  const [changeOpen, setChangeOpen] = useState(false);

  const paidDate = payment.paidAt
    ? new Date(payment.paidAt).toLocaleDateString('es-AR')
    : null;

  const canChange =
    payment.status === 'CAPTURED' &&
    payment.method !== 'MERCADOPAGO' &&
    !['CANCELLED', 'COMPLETED'].includes(orderLifecycleStatus);

  return (
    <>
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
                  {t('detail.paymentVia', { provider: payment.provider })}
                </span>
              )}
            </div>
          }
          action={
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-xs font-bold font-mono tabular-nums text-primary">
                {formatCurrency(payment.amount, 'es-AR', currency)}
              </span>
              {canChange && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => setChangeOpen(true)}
                  title={t('detail.actions.changePaymentMethod')}
                >
                  <ArrowLeftRight className="h-3 w-3" />
                </Button>
              )}
            </div>
          }
        />
      </BaseCard>

      {canChange && (
        <ChangePaymentMethodDialog
          orderId={orderId}
          payment={payment}
          currency={currency}
          open={changeOpen}
          onOpenChange={setChangeOpen}
        />
      )}
    </>
  );
}
