export const ORDER_EVENT_TYPE_KEYS = [
  'CREATED',
  'STATUS_CHANGED',
  'PAYMENT_UPDATED',
  'PAYMENT_METHOD_CHANGED',
  'FULFILLMENT_UPDATED',
  'CANCELLED',
  'REFUNDED',
  'NOTE_ADDED',
] as const

export type EventTypeKey = (typeof ORDER_EVENT_TYPE_KEYS)[number]

/**
 * Expected fulfillment sub-status progression per fulfillment type — lets the
 * tracking timeline show upcoming (not-yet-reached) stages as faded preview
 * items, so the buyer always knows what's next.
 */
export const FULFILLMENT_SUB_STATUS_PATH = {
  PICKUP: ['IN_PREPARATION', 'READY_FOR_PICKUP', 'PICKED_UP'],
  DELIVERY: ['IN_PREPARATION', 'AWAITING_COURIER', 'IN_TRANSIT', 'ARRIVING', 'DELIVERED'],
} as const satisfies Record<'PICKUP' | 'DELIVERY', readonly string[]>
