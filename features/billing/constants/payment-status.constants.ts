import type { PaymentStatus } from '@/features/billing/types/billing';
import type { BadgeVariant } from '@/features/global/types/badge.types';

/** Maps payment status to its badge variant. */
export const PAYMENT_STATUS_BADGE_VARIANTS: Record<PaymentStatus, BadgeVariant> = {
  APPROVED: 'success',
  PENDING: 'warning',
  REJECTED: 'danger',
  REFUNDED: 'info',
  PARTIALLY_REFUNDED: 'info',
  CANCELLED: 'muted',
};

export const PAYMENT_STATUS_TRANSLATION_KEYS: Record<PaymentStatus, string> = {
  APPROVED: 'approved',
  PENDING: 'pending',
  REJECTED: 'rejected',
  REFUNDED: 'refunded',
  PARTIALLY_REFUNDED: 'partiallyRefunded',
  CANCELLED: 'cancelled',
};

/** Translation keys for the MercadoPago subscription status labels. */
export const SUBSCRIPTION_STATUS_TRANSLATION_KEYS: Record<string, string> = {
  AUTHORIZED: 'authorized',
  PENDING: 'pending',
  CANCELLED: 'cancelled',
  PAUSED: 'paused',
};
