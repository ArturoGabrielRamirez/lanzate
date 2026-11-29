'use client';

import { useTranslations } from 'next-intl';

import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import type { OrderLifecycleBadgeProps } from '@/features/sales/types/orders-list.types';
import { lifecycleStatusTone } from '@/features/sales/utils/order-status-display';

/** The lifecycle status of an order (open, completed, cancelled, quote) as a StatusBadge. */
export function OrderLifecycleBadge({ status }: OrderLifecycleBadgeProps) {
  const t = useTranslations('orders.lifecycleStatus');

  return <StatusBadge tone={lifecycleStatusTone(status)}>{t(status as Parameters<typeof t>[0], { defaultValue: status })}</StatusBadge>;
}
