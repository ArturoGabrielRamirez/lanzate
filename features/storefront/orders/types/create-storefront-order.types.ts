export interface StorefrontOrderItemInput {
  variantId: string
  productId: string
  quantity: number
}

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
  | {
      type: 'DIGITAL'
    }

export interface CreateStorefrontOrderInput {
  storeId: string
  branchId: string
  items: StorefrontOrderItemInput[]
  fulfillment: StorefrontFulfillmentInput

  customerName?: string
  customerEmail?: string
  customerPhone?: string

  clientReferenceId?: string
}

export interface CreateStorefrontOrderResult {
  orderId: string
  saleNumber: number
  total: number
  createdAt: string
  lifecycleStatus: string
  paymentStatus: string
}

export interface CreateStorefrontOrderDataInput {
  userId: string | null
  input: CreateStorefrontOrderInput
  /** Store-level flat shipping rate (from StoreCheckoutSettings); branch-level rate takes precedence */
  storeShippingFlatRate: number | null
  /** Store-level free-shipping threshold (from StoreCheckoutSettings); branch-level threshold takes precedence */
  storeShippingFreeAbove: number | null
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
