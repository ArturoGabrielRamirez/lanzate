'use client';

/**
 * PaymentStatusBadge Component
 *
 * Color-coded badge displaying payment status.
 * Uses the global Badge with a status variant.
 *
 * Status colors:
 * - APPROVED: green
 * - PENDING: amber
 * - REJECTED: red
 * - REFUNDED / PARTIALLY_REFUNDED: blue
 * - CANCELLED: gray
 */

import { useTranslations } from 'next-intl';

import { PAYMENT_STATUS_BADGE_VARIANTS, PAYMENT_STATUS_TRANSLATION_KEYS } from '@/features/billing/constants/payment-status.constants';
import type { PaymentStatusBadgeProps } from '@/features/billing/types/components';
import { Badge } from '@/features/global/components/badge/badge';

export function PaymentStatusBadge({ status, className }: PaymentStatusBadgeProps) {
  const t = useTranslations('billing.paymentStatus');
  const label = PAYMENT_STATUS_TRANSLATION_KEYS[status] ? t(PAYMENT_STATUS_TRANSLATION_KEYS[status]) : status;

  return (
    <Badge variant={PAYMENT_STATUS_BADGE_VARIANTS[status] ?? 'muted'} className={className}>
      {label}
    </Badge>
  );
}
