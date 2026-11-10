import { DIGITAL_FULFILLMENT_GROUP } from '@/features/sales/constants/fulfillment'
import type {
  OrderFulfillmentPlan,
  PlanOrderFulfillmentsInput,
} from '@/features/sales/types/order-creation.types'

/**
 * Plan Order Fulfillments (sales-digital-delivery-plan.md, fase 2)
 *
 * The server, never the buyer, decides which lines are delivered digitally,
 * from each product's `isDigital`:
 * - only physical lines → what the screen asked for, untouched;
 * - only digital lines  → one DIGITAL fulfillment, whatever the screen sent
 *   (no pickup, no delivery address, no shipping);
 * - both                → the screen's pickup/delivery for the physical lines
 *   and a second, DIGITAL fulfillment for the digital ones (mixed fulfillment,
 *   digital lines in DIGITAL_FULFILLMENT_GROUP).
 *
 * `requestedType` is undefined when the storefront sent no fulfillment (a
 * digital-only cart skips that step): the caller rejects it if there are
 * physical lines. Physical lines keep any fulfillmentGroup they came with.
 *
 * Pure function.
 */
export function planOrderFulfillments<TItem extends { isDigital: boolean; fulfillmentGroup?: string }>({
  items,
  requestedType,
  useMixedFulfillment,
}: PlanOrderFulfillmentsInput<TItem>): OrderFulfillmentPlan<TItem> {
  const hasDigital = items.some((item) => item.isDigital)
  const hasPhysical = items.some((item) => !item.isDigital)

  if (!hasDigital) {
    return { items, fulfillmentType: requestedType, useMixedFulfillment, hasPhysical, hasDigital }
  }

  if (!hasPhysical) {
    return {
      items: items.map((item) => ({ ...item, fulfillmentGroup: undefined })),
      fulfillmentType: 'DIGITAL',
      useMixedFulfillment: false,
      hasPhysical,
      hasDigital,
    }
  }

  return {
    items: items.map((item) => (item.isDigital ? { ...item, fulfillmentGroup: DIGITAL_FULFILLMENT_GROUP } : item)),
    fulfillmentType: requestedType,
    useMixedFulfillment: true,
    hasPhysical,
    hasDigital,
  }
}
