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

import type { PaymentStatus } from '@/features/billing/types/billing';
import type { PaymentStatusBadgeProps } from '@/features/billing/types/components';
import { Badge } from '@/features/global/components/badge/badge';
import type { BadgeVariant } from '@/features/global/types/badge.types';

/** Maps payment status to its badge variant. */
const STATUS_VARIANTS: Record<PaymentStatus, BadgeVariant> = {
  APPROVED: 'success',
  PENDING: 'warning',
  REJECTED: 'danger',
  REFUNDED: 'info',
  PARTIALLY_REFUNDED: 'info',
  CANCELLED: 'muted',
};

const STATUS_TRANSLATION_KEYS: Record<PaymentStatus, string> = {
  APPROVED: 'approved',
  PENDING: 'pending',
  REJECTED: 'rejected',
  REFUNDED: 'refunded',
  PARTIALLY_REFUNDED: 'partiallyRefunded',
  CANCELLED: 'cancelled',
};

export function PaymentStatusBadge({ status, className }: PaymentStatusBadgeProps) {
  const t = useTranslations('billing.paymentStatus');
  const label = STATUS_TRANSLATION_KEYS[status] ? t(STATUS_TRANSLATION_KEYS[status]) : status;

  return (
    <Badge variant={STATUS_VARIANTS[status] ?? 'muted'} className={className}>
      {label}
    </Badge>
  );
}
