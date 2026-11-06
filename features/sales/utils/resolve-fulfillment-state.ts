import type { FulfillmentState, OrderChannel, OrderFulfillmentType, PosCheckoutMode } from '@/features/sales/types/order-creation.types'

/**
 * Derive initial fulfillment status and sub-status from checkout mode + fulfillment type.
 *
 * Rules:
 * - PAID + PICKUP + no scheduledFor   → COMPLETED / PICKED_UP (instant sale, customer took it)
 * - PAID + PICKUP + scheduledFor      → PENDING / IN_PREPARATION (will pick up later)
 * - PAID + PICKUP at another branch   → PENDING / IN_PREPARATION (M3: the customer
 *   picks it up there, that branch marks it picked up)
 * - PAID + DELIVERY                   → PENDING / AWAITING_COURIER
 * - PAID + DIGITAL                    → PENDING (not handed over at checkout —
 *   needs "Hacer disponible" by hand, same as STOREFRONT; M29 resto, Hallazgo
 *   B of sales-m29-digital-revoke-completion.md. Unreachable from POS today —
 *   posOrderSchema only accepts PICKUP/DELIVERY there — fixed defensively for
 *   whenever/if that changes.)
 * - PREORDER (any type)               → AWAITING_STOCK
 * - Everything else                   → PENDING
 * - STOREFRONT orders (point 12)      → PENDING, pickup IN_PREPARATION /
 *   delivery AWAITING_COURIER — the store prepares what the buyer ordered
 */
export function resolveFulfillmentState(
  checkoutMode: PosCheckoutMode,
  fulfillmentType: OrderFulfillmentType,
  scheduledFor: string | undefined,
  channel: OrderChannel = 'POS',
  pickupElsewhere = false
): FulfillmentState {
  if (channel === 'STOREFRONT') {
    return {
      status: 'PENDING',
      pickupStatus: fulfillmentType === 'PICKUP' ? 'IN_PREPARATION' : null,
      deliveryStatus: fulfillmentType === 'DELIVERY' ? 'AWAITING_COURIER' : null,
    }
  }

  if (checkoutMode === 'PREORDER') {
    return { status: 'AWAITING_STOCK', pickupStatus: null, deliveryStatus: null }
  }

  if (checkoutMode === 'PAID') {
    if (fulfillmentType === 'DELIVERY') {
      return { status: 'PENDING', pickupStatus: null, deliveryStatus: 'AWAITING_COURIER' }
    }
    if (fulfillmentType === 'DIGITAL') {
      // Unlike an instant pickup, a digital sale isn't handed over at
      // checkout — someone still has to flip it to "available" by hand
      // (D9's payLaterEnabled check runs there, and it's the terminal/
      // COMPLETED step now, M29 resto opción b). Same PENDING the storefront
      // branch above already uses.
      return { status: 'PENDING', pickupStatus: null, deliveryStatus: null }
    }
    // PICKUP
    if (!scheduledFor && !pickupElsewhere) {
      return { status: 'COMPLETED', pickupStatus: 'PICKED_UP', deliveryStatus: null }
    }
    return { status: 'PENDING', pickupStatus: 'IN_PREPARATION', deliveryStatus: null }
  }

  return { status: 'PENDING', pickupStatus: null, deliveryStatus: null }
}
