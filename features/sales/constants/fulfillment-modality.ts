import { Package, Truck } from 'lucide-react'

import type { PosFulfillmentType } from '@/features/sales/types/order-creation.types'

export const FULFILLMENT_MODALITY_OPTIONS: {
  value: PosFulfillmentType
  icon: typeof Package
  labelKey: string
}[] = [
  { value: 'PICKUP', icon: Package, labelKey: 'fulfillment.pickup' },
  { value: 'DELIVERY', icon: Truck, labelKey: 'fulfillment.delivery' },
]