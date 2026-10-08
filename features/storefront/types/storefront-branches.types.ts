/**
 * Storefront Branches and Payment Methods Types
 *
 * Types for branch availability and payment methods returned to the client
 * during the checkout flow. Only buyer-relevant fields are included.
 */

export type BranchCartItem = {
  variantId: string
  quantity: number
}

export type StorefrontBranch = {
  branchId: string
  name: string
  fulfillmentTypes: Array<'PICKUP' | 'DELIVERY'>
  disabled: boolean
  disabledReason?: string
  deliveryFlatRate: number | null
  deliveryFreeAbove: number | null
}

export type StorefrontPaymentMethod = {
  id: string
  type: string
  label: string | null
  surchargeType: string
  surchargeValue: number
}
