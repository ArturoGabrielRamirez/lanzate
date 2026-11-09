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
 * - PAID + DIGITAL                    → PENDING (released when the order is
 *   charged in full, or by hand with "Hacer disponible" — fase 3 of
 *   sales-digital-delivery-plan.md; the server builds DIGITAL fulfillments
 *   from Product.isDigital since fase 2)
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
      // Created PENDING like the storefront's: it becomes available (its
      // terminal/COMPLETED step, M29 resto opción b) when the order is
      // charged in full — releaseDigitalFulfillmentsData, in the same
      // transaction for a paid sale (sales-digital-delivery-plan.md, fase 3) —
      // or by hand with "Hacer disponible" (D9's payLaterEnabled check).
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
