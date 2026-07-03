/**
 * Checkout Types
 *
 * Prop types for checkout-related components.
 * All component prop types live here (never inline).
 */

export type CheckoutFormProps = {
  storeId: string
  subdomain: string
}

export type MpBricksWidgetProps = {
  orderId: string
  subdomain: string
}

export type CheckoutOrderSummaryProps = {
  surchargeType: string | null
  surchargeValue: number
}
