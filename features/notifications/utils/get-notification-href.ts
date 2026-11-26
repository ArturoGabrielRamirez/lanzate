import type { NotificationType } from '@prisma/client'

const ORDER_TYPES: ReadonlySet<NotificationType> = new Set<NotificationType>([
  'ORDER_RECEIVED',
  'ORDER_CANCELLED',
  'REFUND_PROCESSED',
  'ORDER_PAID',
  'ORDER_PAYMENT_ISSUE',
  'ORDER_EXPIRED_UNITS',
  'ORDER_OFFLINE_WARNINGS',
])

/**
 * Where a notification leads when it is clicked, without the locale prefix, or
 * null when it has no screen of its own (or an older notification that was
 * saved before the store's subdomain went into the payload).
 */
export function getNotificationHref(type: NotificationType, payload: Record<string, unknown>): string | null {
  const subdomain = typeof payload.storeSubdomain === 'string' && payload.storeSubdomain ? payload.storeSubdomain : null
  if (!subdomain) return null

  if (type === 'WITHDRAWAL_REQUESTED' && typeof payload.requestId === 'string') {
    return `/stores/${subdomain}/orders/withdrawals/${payload.requestId}`
  }
  if (ORDER_TYPES.has(type) && typeof payload.orderId === 'string') {
    return `/stores/${subdomain}/orders/${payload.orderId}`
  }
  return null
}
