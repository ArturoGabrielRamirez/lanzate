'use client';

import { useTranslations } from 'next-intl';

import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import type { PaymentStatusBadgeProps } from '@/features/sales/types/components';
import { paymentStatusTone } from '@/features/sales/utils/order-status-display';

/** The payment status of an order (paid, pending, partial, refunded) as a StatusBadge with its short label. */
export function PaymentStatusBadge({ status }: PaymentStatusBadgeProps) {
  const t = useTranslations('orders.paymentStatus');

  return <StatusBadge tone={paymentStatusTone(status)}>{t(status as Parameters<typeof t>[0], { defaultValue: status })}</StatusBadge>;
}
