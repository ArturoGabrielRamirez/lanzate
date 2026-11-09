/**
 * Checkout Types
 *
 * Prop types for checkout-related components.
 * All component prop types live here (never inline).
 */


import type { StorefrontBranch, StorefrontPaymentMethod } from '@/features/storefront/types/storefront-branches.types'

export type CheckoutPageParams = {
  locale: string
  subdomain: string
}

export type CheckoutFormProps = {
  storeId: string
  subdomain: string
  shippingFlatRate: number | null
  shippingFreeAbove: number | null
  storeLegalContent: string | null
  storeName: string
  /** Whether the buyer has an active session — when true, the order is created
   *  already linked to their account instead of as an anonymous guest order. */
  isAuthenticated: boolean
  /** The store lets buyers order without an account. Off and without a
   *  session, the checkout shows CheckoutAccountRequired instead of the form. */
  allowGuestCheckout: boolean
  /** Store tax rate (0–100), added on products like in the POS. */
  taxRate: number
  /** Minimum products amount after discounts, null = none. */
  minimumOrderAmount: number | null
  /** Maximum products amount after discounts for an online order, null = none. */
  maximumOrderAmount: number | null
  /** How long an unpaid order holds its stock, shown before confirming (block 3). */
  reservationMinutesMercadoPago: number
  reservationHoursOther: number
}

export type CheckoutOrderSummaryProps = {
  /** Totals from the shared calculator (same as the server). */
  totals: import('@/features/sales/types/order-totals.types').OrderTotals
  taxRate: number
  /** Effective (branch → store) flat rate — shown struck through when free shipping applies. */
  shippingFlatRate: number | null
  minimumOrderAmount: number | null
  maximumOrderAmount: number | null
  fulfillmentType: 'PICKUP' | 'DELIVERY' | null
  /** Display name of the selected payment method (label override or translated type), null until one is chosen. */
  paymentMethodName: string | null
  /** Surcharge of the selected payment method on the total (point 14) — 0 until one with a surcharge is chosen. */
  surchargeTotal: number
}

export type CheckoutBranchSectionProps = {
  branches: StorefrontBranch[]
  branchesLoading: boolean
  cartEmpty: boolean
  selectedBranchId: string | null
  selectedFulfillmentType: 'PICKUP' | 'DELIVERY' | null
  onBranchSelect: (branchId: string) => void
  onFulfillmentSelect: (type: 'PICKUP' | 'DELIVERY') => void
  /** The buyer's branch or fulfillment type was replaced after the cart changed. */
  selectionChanged?: boolean
  branchIdError?: string
  fulfillmentTypeError?: string
}

export type CheckoutPaymentSectionProps = {
  paymentMethods: StorefrontPaymentMethod[]
  methodsLoading: boolean
  selectedBranchId: string | null
  selectedPaymentMethodId: string | null
  onSelect: (id: string) => void
}

export type BuildStorefrontCheckoutTotalsInput = {
  /** isDigital comes from the server (storefront availability), never stored in the cart. */
  items: Array<import('@/features/storefront/types/cart.types').CartItem & { isDigital?: boolean }>
  taxRate: number
  fulfillmentType: 'PICKUP' | 'DELIVERY' | null
  /** Effective (branch → store) flat rate and free-shipping threshold. */
  shippingFlatRate: number | null
  shippingFreeAbove: number | null
  minimumOrderAmount: number | null
  /** Online maximum (same base as the minimum); absent/null = none. */
  maximumOrderAmount?: number | null
}

export type CheckoutAccountRequiredProps = {
  subdomain: string
}

export type CheckoutSessionNoticeProps = {
  kind: import('@/features/storefront/utils/checkout-session-outcome').CheckoutSessionOutcome
  subdomain: string
  /** Sends the same order again as a guest (only offered for sessionExpiredGuest). */
  onContinueAsGuest: () => void
  disabled?: boolean
}
