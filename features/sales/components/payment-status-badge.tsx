'use client';

import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import type { PaymentStatusBadgeProps } from '@/features/sales/types/components';
import { paymentBadgeVariant } from '@/features/sales/utils/order-status-display';

export function PaymentStatusBadge({ status }: PaymentStatusBadgeProps) {
  const t = useTranslations('orders.paymentStatus');

  return (
    <Badge variant={paymentBadgeVariant(status)} size="sm">
      {t(status as Parameters<typeof t>[0], { defaultValue: status })}
    </Badge>
  );
}
