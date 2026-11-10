export interface StorefrontOrderItemInput {
  variantId: string
  productId: string
  quantity: number
  /** Unit price the buyer saw in the summary — compared by the server, never charged. */
  expectedUnitPrice?: number
  /** Campaigns the buyer saw applied to this line — lets the server report PROMO_ENDED. */
  expectedSaleEventIds?: string[]
  /** Legacy single-campaign form, from carts built before combinable campaigns (D1). */
  expectedSaleEventId?: string | null
}

/** Pickup or delivery: the buyer never chooses DIGITAL (sales-bajo-signed-in-checkout-schema.md). */
export type StorefrontFulfillmentInput =
  | {
      type: 'DELIVERY'
      address: Record<string, unknown>
      deliveryNotes?: string
    }
  | {
      type: 'PICKUP'
      pickupNotes?: string
    }

export interface CreateStorefrontOrderInput {
  storeId: string
  branchId: string
  items: StorefrontOrderItemInput[]
  /** Absent for an all-digital cart: nothing to pick up or ship (fase 2). */
  fulfillment?: StorefrontFulfillmentInput

  // Required by the checkout schema; optional here because the service is
  // also called directly (tests, internal callers) with an already-checked input
  customerName?: string
  customerEmail?: string
  customerPhone?: string

  clientReferenceId?: string

  /** Total the buyer saw in the summary — compared by the server, never charged. */
  expectedTotal?: number

  /** Surcharge of the chosen method the buyer saw — compared by the server, never charged (M22). */
  expectedSurchargeTotal?: number

  /** BranchPaymentMethod the buyer chose; its surcharge goes into the order total (point 14). */
  paymentMethodId?: string
}

export interface CreateStorefrontOrderResult {
  orderId: string
  saleNumber: number
  total: number
  createdAt: string
  lifecycleStatus: string
  paymentStatus: string
  /** The clientReferenceId already had an order: it is returned, nothing was created now (M30). */
  replayed: boolean
}

/** Input for the pure computeShippingTotal helper */
export interface ComputeShippingTotalInput {
  fulfillmentType: string
  subtotal: number
  branchDeliveryFlatRate: number | null
  branchDeliveryFreeAbove: number | null
  storeShippingFlatRate: number | null
  storeShippingFreeAbove: number | null
}

/** Who is placing an online order, for the fake-order limits (block 3). */
export interface StorefrontOrderLimitsInput {
  storeId: string
  userId: string | null
  customerEmail?: string | null
  clientIpHash: string | null
}

export interface CreateStorefrontOrderOptions {
  /** HMAC of the buyer's IP (getClientIpHash); null skips the per-IP limits. */
  clientIpHash?: string | null
}
