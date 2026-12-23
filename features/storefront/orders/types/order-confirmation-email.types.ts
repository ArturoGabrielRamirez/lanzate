import type { OrderTrackingData } from '@/features/storefront/types/tracking.types'

export interface BuildOrderConfirmationEmailInput {
  tracking: OrderTrackingData
  customerName: string | null
  storeName: string
  orderUrl: string
  withdrawalUrl: string
}

/** Who the confirmation goes to and which store it is from. */
export interface OrderConfirmationRecipient {
  customerEmail: string
  customerName: string | null
  storeName: string
  storeSubdomain: string
}
