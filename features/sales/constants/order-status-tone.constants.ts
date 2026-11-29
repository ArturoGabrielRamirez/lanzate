import type { StatusTone } from '@/features/global/types/status-badge.types';

/**
 * StatusBadge tone of each lifecycle status of an order: completed is the healthy end, open is
 * informational (still in progress), a quote is a draft (muted) and a cancelled order is danger.
 */
export const ORDER_LIFECYCLE_STATUS_TONE: Record<string, StatusTone> = {
  COMPLETED: 'success',
  OPEN: 'info',
  QUOTE: 'muted',
  CANCELLED: 'danger',
};

/**
 * StatusBadge tone of each payment status of an order: paid is success, a pending payment is
 * informational, a partial payment or partial refund needs a look (warning) and a full refund is
 * over (muted).
 */
export const ORDER_PAYMENT_STATUS_TONE: Record<string, StatusTone> = {
  PAID: 'success',
  UNPAID: 'info',
  PARTIALLY_PAID: 'warning',
  PARTIALLY_REFUNDED: 'warning',
  REFUNDED: 'muted',
};

/** Tone of a status the maps do not know. */
export const ORDER_STATUS_FALLBACK_TONE: StatusTone = 'muted';

/** Query of the "pending payments" banner: the open + unpaid orders the banner counts. */
export const ORDERS_UNPAID_BANNER_QUERY = 'lifecycleStatus=OPEN&paymentStatus=UNPAID';
