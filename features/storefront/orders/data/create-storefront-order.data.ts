import { computeShippingTotal as computeSharedShippingTotal } from '@/features/sales/utils/compute-order-totals'
import type { ComputeShippingTotalInput } from '@/features/storefront/orders/types/create-storefront-order.types'

/**
 * Compute Shipping Total
 *
 * Storefront adapter over the shared shipping rule (features/sales/utils/compute-order-totals),
 * so the POS and the storefront always charge the same shipping:
 * branch rate → store rate → 0, free when the discounted subtotal reaches the threshold
 * (branch → store). Returns 0 for anything but DELIVERY.
 *
 * Storefront orders themselves are created by the single sale transaction
 * (createOrderTransaction, via createStorefrontOrderService — point 12).
 */
export function computeShippingTotal(params: ComputeShippingTotalInput): number {
  return computeSharedShippingTotal({
    fulfillmentType: params.fulfillmentType,
    netSubtotal: params.subtotal,
    branchFlatRate: params.branchDeliveryFlatRate,
    branchFreeAbove: params.branchDeliveryFreeAbove,
    storeFlatRate: params.storeShippingFlatRate,
    storeFreeAbove: params.storeShippingFreeAbove,
  })
}
