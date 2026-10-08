import type { PaymentStatus, SubscriptionStatus } from '@prisma/client';

/** Maps MercadoPago raw payment status strings to our DB PaymentStatus enum. */
export const MP_PAYMENT_STATUS_MAP: Record<string, PaymentStatus> = {
  approved: 'APPROVED',
  pending: 'PENDING',
  rejected: 'REJECTED',
  refunded: 'REFUNDED',
  partially_refunded: 'PARTIALLY_REFUNDED',
  cancelled: 'CANCELLED',
  in_process: 'PENDING',
  in_mediation: 'PENDING',
  charged_back: 'REFUNDED',
};

/** Maps MercadoPago raw subscription status strings to our DB SubscriptionStatus enum. */
export const MP_SUBSCRIPTION_STATUS_MAP: Record<string, SubscriptionStatus> = {
  authorized: 'AUTHORIZED',
  pending: 'PENDING',
  paused: 'PAUSED',
  cancelled: 'CANCELLED',
};

/** Default DB status when MercadoPago status cannot be mapped. */
export const MP_DEFAULT_DB_STATUS: PaymentStatus | SubscriptionStatus = 'PENDING';

/** Default raw MercadoPago status string used as API response fallback. */
export const MP_RAW_DEFAULT_STATUS = 'pending';

/** Default billing currency code. */
export const BILLING_DEFAULT_CURRENCY = 'ARS';

/** Subscription status assigned to free-tier users (no active subscription). */
export const SUBSCRIPTION_FREE_STATUS: SubscriptionStatus = 'AUTHORIZED';
