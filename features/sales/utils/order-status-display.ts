import { STATUS_TONE_BADGE_VARIANT } from '@/features/global/constants/status-badge.constants';
import type { BadgeVariant } from '@/features/global/types/badge.types';
import type { StatusTone } from '@/features/global/types/status-badge.types';
import {
  ORDER_LIFECYCLE_STATUS_TONE,
  ORDER_PAYMENT_STATUS_TONE,
  ORDER_STATUS_FALLBACK_TONE,
} from '@/features/sales/constants/order-status-tone.constants';

/** Tone of the lifecycle status of an order (the admin list reads it through StatusBadge). */
export function lifecycleStatusTone(status: string): StatusTone {
  return ORDER_LIFECYCLE_STATUS_TONE[status] ?? ORDER_STATUS_FALLBACK_TONE;
}

/** Tone of the payment status of an order (the admin list reads it through StatusBadge). */
export function paymentStatusTone(status: string): StatusTone {
  return ORDER_PAYMENT_STATUS_TONE[status] ?? ORDER_STATUS_FALLBACK_TONE;
}

/** Badge variant of the lifecycle status, for the buyer-side cards and the order detail. */
export function lifecycleBadgeVariant(status: string): BadgeVariant {
  return STATUS_TONE_BADGE_VARIANT[lifecycleStatusTone(status)];
}

/** Badge variant of the payment status, for the buyer-side cards and the order detail. */
export function paymentBadgeVariant(status: string): BadgeVariant {
  return STATUS_TONE_BADGE_VARIANT[paymentStatusTone(status)];
}

export function fulfillmentStatusVariant(status: string): BadgeVariant {
  switch (status) {
    case 'COMPLETED':      return 'success';
    case 'IN_PROGRESS':    return 'info';
    case 'PENDING':        return 'info';
    case 'AWAITING_STOCK': return 'warning';
    case 'CANCELLED':
    case 'FAILED':         return 'danger';
    default:               return 'muted';
  }
}
