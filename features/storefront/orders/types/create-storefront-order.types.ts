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
}

