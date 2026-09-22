/**
 * Checkout Types
 *
 * Prop types for checkout-related components.
 * All component prop types live here (never inline).
 */


import type { CheckoutUiValues } from '@/features/storefront/orders/schemas/checkout-ui.schema'
import type { StorefrontBranch, StorefrontPaymentMethod } from '@/features/storefront/types/storefront-branches.types'

import type { UseFormRegister, FieldErrors } from 'react-hook-form'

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

export type CheckoutCustomerInfoSectionProps = {
  register: UseFormRegister<CheckoutUiValues>
  errors: FieldErrors<CheckoutUiValues>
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

export type CheckoutDeliveryAddressSectionProps = {
  register: UseFormRegister<CheckoutUiValues>
  errors: FieldErrors<CheckoutUiValues>
}

export type CheckoutPaymentSectionProps = {
  paymentMethods: StorefrontPaymentMethod[]
  methodsLoading: boolean
  selectedBranchId: string | null
  selectedPaymentMethodId: string | null
  onSelect: (id: string) => void
}
