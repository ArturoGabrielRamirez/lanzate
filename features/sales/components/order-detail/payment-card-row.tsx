'use client';

import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Text } from '@/features/global/components/typography/text/text';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { formatCurrency } from '@/features/global/utils/format-currency';
import type { PaymentCardRowProps } from '@/features/sales/types/order-detail.types';
import { paymentMethodIcon, paymentStatusVariant } from '@/features/sales/utils/payment-display';

export function PaymentCardRow({ payment, currency, isMobile }: PaymentCardRowProps) {
  const t = useTranslations('orders');

  const amount =
    typeof payment.amount === 'object'
      ? (payment.amount as { toNumber: () => number }).toNumber()
      : Number(payment.amount);

  const paidDate = payment.paidAt
    ? new Date(payment.paidAt).toLocaleDateString('es-AR')
    : '—';

  const statusVariant = paymentStatusVariant(payment.status);

  return (
    <BaseCard
      grainy
      rounded="md"
      hover="primary"
      layout={isMobile ? 'column' : 'row'}
      size={isMobile ? 'md' : 'sm'}
      divided={!isMobile}
      padding="none"
      columnGap={isMobile ? 'sm' : 'none'}
      className={!isMobile ? 'grid! grid-cols-[2fr_1fr_1fr_1fr]' : undefined}
    >
      <BaseCardHeader
        className="max-md:pb-0"
        title={
          <div className="flex items-center gap-2">
            {paymentMethodIcon(payment.method)}
            <span>{t(`paymentMethod.${payment.method}`)}</span>
          </div>
        }
        description={payment.provider ? `via ${payment.provider}` : undefined}
        action={
          isMobile && (
            <Typography variant="large" className="font-bold">
              {formatCurrency(amount, 'es-AR', currency)}
            </Typography>
          )
        }
      />

      {!isMobile && (
        <BaseCardContent className="grow justify-center">
          <Badge variant={statusVariant} size="sm">
            {t(`paymentTxnStatus.${payment.status}`)}
          </Badge>
        </BaseCardContent>
      )}

      {!isMobile && (
        <BaseCardContent className="grow justify-center">
          <Text size="xs" className="font-mono text-muted-foreground">
            {paidDate}
          </Text>
        </BaseCardContent>
      )}

      {!isMobile && (
        <BaseCardFooter align="center" className="w-auto flex-none">
          <Text size="sm" className="font-bold font-mono tabular-nums text-primary">
            {formatCurrency(amount, 'es-AR', currency)}
          </Text>
        </BaseCardFooter>
      )}
    </BaseCard>
  );
}
