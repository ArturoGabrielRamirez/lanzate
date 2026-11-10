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
  from: Record<string, unknown> | null
  to: Record<string, unknown> | null
}

export type OrderTrackingPayment = {
  method: string
  /** Name of a custom "Otro" method, when it was one. */
  methodLabel?: string | null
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

/** A digital line of the order and where it stands (sales-digital-delivery-plan.md, fase 6). */
export type OrderTrackingDownload = {
  productName: string
  state: 'AVAILABLE' | 'PENDING' | 'REVOKED'
  /** The store's download page, only while AVAILABLE. */
  url: string | null
}

export type OrderTrackingData = {
  orderId: string
  saleNumber: number
  lifecycleStatus: string
  paymentStatus: string
  fulfillmentType: string | null
  /** Digital lines with their download state; empty when the order has none. */
  downloads: OrderTrackingDownload[]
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
   * Guest order with an email: show the "create your account" banner.
   * The page is public, so neither the user id nor the email are sent.
   */
  canClaimAccount: boolean
  /** What's still to pay. */
  balanceDue: number
  /** Open order, balance due and Mercado Pago chosen: offer "Pagar con Mercado Pago" (block 2, M26). */
  canPayWithMercadoPago: boolean
  /** ISO date — the order holds its stock until then (block 3); null when nothing expires. */
  reservationExpiresAt: string | null
  /** Cancelled because its reservation expired without payment. */
  expiredUnpaid: boolean
}

export type MpPayCardProps = {
  orderId: string
  subdomain: string
  balanceDue: number
  currency: string
}

/** Query params Mercado Pago adds when it sends the buyer back (back_urls, block 2). */
export type MpReturnParams = {
  /** Which back_url: success / pending / failure. */
  status: string | null
  paymentId: string | null
}

export type OrderTrackingClientProps = {
  initialData: OrderTrackingData
  subdomain: string
  mpReturn?: MpReturnParams
}

/** What the order page tells the buyer after coming back from Mercado Pago. */
export type MpReturnNotice = 'approved' | 'processing' | 'failed'

export type PaymentInstructionsCardProps = {
  paymentMethod: NonNullable<OrderTrackingData['paymentMethod']>
}

export type OrderTrackingPageParams = {
  locale: string
  subdomain: string
  orderId: string
}

export type OrderTrackingPageSearchParams = {
  mp?: string
  payment_id?: string
  collection_id?: string
}

export type OrderStatusTimelineProps = {
  events: OrderTrackingEvent[]
  fulfillmentType: string | null
}

export type OrderDownloadsSectionProps = {
  downloads: OrderTrackingDownload[]
}

export type OrderSummarySectionProps = {
  data: OrderTrackingData
}
