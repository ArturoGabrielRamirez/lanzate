import type { PosFulfillmentType } from '@/features/sales/types/order-creation.types'

export interface BranchFulfillmentOptions {
  allowedModes: PosFulfillmentType[]
  effectiveDefaultMode: PosFulfillmentType
  resolvedFulfillmentType: PosFulfillmentType
  isDeliveryAllowed: boolean
  isPickupAllowed: boolean
  isBlocked: boolean
}
