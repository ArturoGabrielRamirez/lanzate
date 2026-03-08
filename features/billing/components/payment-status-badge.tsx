'use client';

/**
 * PaymentStatusBadge Component
 *
 * Color-coded badge displaying payment status.
 * Uses shadcn/ui Badge with appropriate variant styling.
 *
 * Status colors:
 * - APPROVED: green (default)
 * - PENDING: yellow (secondary)
 * - REJECTED: red (destructive)
 * - REFUNDED: blue (outline)
 * - PARTIALLY_REFUNDED: blue (outline)
 * - CANCELLED: gray (secondary)
 */

import { useTranslations } from 'next-intl';

import type { PaymentStatus } from '@/features/billing/types/billing';
import type { PaymentStatusBadgeProps } from '@/features/billing/types/components';
import { Badge } from '@/features/shadcn/components/ui/badge';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Maps payment status to badge variant and custom styles
 */
function getStatusConfig(status: PaymentStatus): {
  variant: 'default' | 'secondary' | 'destructive' | 'outline';
  className?: string;
} {
  switch (status) {
    case 'APPROVED':
      return {
        variant: 'default',
        className: 'bg-green-600 hover:bg-green-700',
      };
    case 'PENDING':
      return {
        variant: 'secondary',
        className: 'bg-yellow-500 text-yellow-950 hover:bg-yellow-600',
      };
    case 'REJECTED':
      return {
        variant: 'destructive',
      };
    case 'REFUNDED':
      return {
        variant: 'outline',
        className: 'border-blue-500 text-blue-600',
      };
    case 'PARTIALLY_REFUNDED':
      return {
        variant: 'outline',
        className: 'border-blue-500 text-blue-600',
      };
    case 'CANCELLED':
      return {
        variant: 'secondary',
      };
    default:
      return {
        variant: 'secondary',
      };
  }
}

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
  const config = getStatusConfig(status);
  const label = STATUS_TRANSLATION_KEYS[status] ? t(STATUS_TRANSLATION_KEYS[status]) : status;

  return (
    <Badge
      variant={config.variant}
      className={cn(config.className, className)}
    >
      {label}
    </Badge>
  );
}
