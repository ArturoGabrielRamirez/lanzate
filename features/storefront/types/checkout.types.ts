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
