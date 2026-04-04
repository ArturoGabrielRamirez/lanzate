import type { FulfillmentState, PosCheckoutMode, PosFulfillmentType } from '@/features/sales/types/order-creation.types'

/**
 * Derive initial fulfillment status and sub-status from checkout mode + fulfillment type.
 *
 * Rules:
 * - PAID + PICKUP + no scheduledFor   → COMPLETED / PICKED_UP (instant sale, customer took it)
 * - PAID + PICKUP + scheduledFor      → PENDING / IN_PREPARATION (will pick up later)
 * - PAID + DELIVERY                   → PENDING / AWAITING_COURIER
 * - PREORDER (any type)               → AWAITING_STOCK
 * - Everything else                   → PENDING
 */
export function resolveFulfillmentState(
  checkoutMode: PosCheckoutMode,
  fulfillmentType: PosFulfillmentType,
  scheduledFor: string | undefined
): FulfillmentState {
  if (checkoutMode === 'PREORDER') {
    return { status: 'AWAITING_STOCK', pickupStatus: null, deliveryStatus: null }
  }

  if (checkoutMode === 'PAID') {
    if (fulfillmentType === 'DELIVERY') {
      return { status: 'PENDING', pickupStatus: null, deliveryStatus: 'AWAITING_COURIER' }
    }
    // PICKUP
    if (!scheduledFor) {
      return { status: 'COMPLETED', pickupStatus: 'PICKED_UP', deliveryStatus: null }
    }
    return { status: 'PENDING', pickupStatus: 'IN_PREPARATION', deliveryStatus: null }
  }

  return { status: 'PENDING', pickupStatus: null, deliveryStatus: null }
}
