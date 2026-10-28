/**
 * Order Tracking Types
 *
 * Types for the order tracking page and its sub-components.
 * Only buyer-safe fields are included — no internal IDs or admin-only data.
 */

export type OrderTrackingItem = {
  productName: string
  quantity: number
  /** List price per unit. */
  unitPrice: number
  /** unitPrice × quantity — what the line shows. */
  lineGross: number
  /** Discount shown below the line (0 = none). */
  lineDiscount: number
  /** What the line actually costs. */
  lineTotal: number
  /** Campaign name saved at sale time, or null. */
  campaignName: string | null
}

export type OrderTrackingEvent = {
  id: string
  eventType: string
  createdAt: string
  note?: string
  from: Record<string, unknown> | null
  to: Record<string, unknown> | null
}

export type OrderTrackingPayment = {
  method: string
  status: string
  amount: number
  paidAt: string | null
}

export type OrderTrackingPaymentMethod = {
  type: string
  label: string | null
  alias: string | null
  cbu: string | null
  bank: string | null
  accountHolder: string | null
  qrImageUrl: string | null
  aliasMp: string | null
}

export type OrderTrackingData = {
  orderId: string
  saleNumber: number
  lifecycleStatus: string
  paymentStatus: string
  fulfillmentType: string | null
  branchName: string
  branchPhone: string | null
  currency: string
  /** subtotal (list prices) − discountTotal + taxTotal + shippingTotal = total */
  subtotal: number
  discountTotal: number
  taxTotal: number
  shippingTotal: number
  /** Payment-method surcharge (point 14). */
  surchargeTotal: number
  total: number
  items: OrderTrackingItem[]
  events: OrderTrackingEvent[]
  payments: OrderTrackingPayment[]
  /**
   * Payment instructions — included only when paymentStatus is UNPAID
   * and the method is not MERCADOPAGO (handled via Bricks webhook instead).
   */
  paymentMethod: OrderTrackingPaymentMethod | null
  /**
   * The database user ID of the buyer who placed this order.
   * null when the order was placed as a guest (anonymous checkout).
   */
  userId: string | null
  /**
   * The email address provided by the buyer at checkout.
   * Populated for both guest and authenticated orders.
   */
  customerEmail: string | null
}

export type OrderTrackingClientProps = {
  initialData: OrderTrackingData
  subdomain: string
}

export type PaymentInstructionsCardProps = {
  paymentMethod: NonNullable<OrderTrackingData['paymentMethod']>
}

export type OrderTrackingPageParams = {
  locale: string
  subdomain: string
  orderId: string
}

export type OrderStatusTimelineProps = {
  events: OrderTrackingEvent[]
  fulfillmentType: string | null
}

export type OrderSummarySectionProps = {
  data: OrderTrackingData
}
