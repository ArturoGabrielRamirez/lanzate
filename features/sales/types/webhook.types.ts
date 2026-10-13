export type WebhookResponse = { ok: boolean; duplicate?: boolean }

export interface StoreOwnerEmailInfo {
  storeName: string
  ownerEmail: string
}

export interface OrderChargebackDetails {
  storeId: string
  orderId: string
  saleNumber: number
  amount: number
  currency: string
}

export type CreateOrderPaymentWebhookEventInput = {
  providerEventId: string | null
  topic: string | null
  type: string | null
  payload: unknown
  payloadHash: string
}

export type UpdateOrderPaymentStatusInput = {
  mpPaymentId?: string | null
  mpStatus: string
  mpStatusDetail?: string
  status: 'CAPTURED' | 'AUTHORIZED' | 'PENDING' | 'CANCELLED' | 'FAILED'
  paidAt?: Date
}
