/**
 * What the buyer's order timeline may show (A6).
 *
 * The tracking page is public — whoever has the link sees it — so it only
 * gets events with their own buyer-facing text, and of each event's state
 * only the keys the timeline reads. NOTE_ADDED (internal notes in English
 * for the owner) and every free-text field (reasons, messages) stay out.
 */
export const BUYER_VISIBLE_EVENT_TYPES = [
  'CREATED',
  'STATUS_CHANGED',
  'PAYMENT_UPDATED',
  'PAYMENT_METHOD_CHANGED',
  'FULFILLMENT_UPDATED',
  'CANCELLED',
  'REFUNDED',
] as const

// label: the name of a custom "Otro" payment method — the store already shows
// it in its checkout (sales-bajo-custom-method-surcharge.md)
const BUYER_EVENT_STATE_KEYS = ['lifecycleStatus', 'paymentStatus', 'fulfillmentStatus', 'subStatus', 'method', 'label'] as const

/** Copies only the state keys the buyer's timeline reads; null when none is there. */
export function pickBuyerEventState(state: unknown): Record<string, unknown> | null {
  if (!state || typeof state !== 'object' || Array.isArray(state)) return null
  const source = state as Record<string, unknown>
  const picked: Record<string, unknown> = {}
  for (const key of BUYER_EVENT_STATE_KEYS) {
    if (key in source) picked[key] = source[key]
  }
  return Object.keys(picked).length > 0 ? picked : null
}
