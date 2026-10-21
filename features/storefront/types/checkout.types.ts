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
}

export type MpBricksWidgetProps = {
  orderId: string
  subdomain: string
}

export type CheckoutOrderSummaryProps = {
  surchargeType: string | null
  surchargeValue: number
  shippingFlatRate: number | null
  shippingFreeAbove: number | null
  fulfillmentType: 'PICKUP' | 'DELIVERY' | null
  /** Display name of the selected payment method (label override or translated type), null until one is chosen. */
  paymentMethodName: string | null
}

export type CheckoutBranchSectionProps = {
  branches: StorefrontBranch[]
  branchesLoading: boolean
  cartEmpty: boolean
  selectedBranchId: string | null
  selectedFulfillmentType: 'PICKUP' | 'DELIVERY' | null
  onBranchSelect: (branchId: string) => void
  onFulfillmentSelect: (type: 'PICKUP' | 'DELIVERY') => void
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
