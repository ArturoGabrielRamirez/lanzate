import { DIGITAL_FULFILLMENT_GROUP, FULFILLMENT_DEFAULT_GROUP } from '@/features/sales/constants/fulfillment'
import type { CreateOrderFulfillmentsDataInput } from '@/features/sales/types/order-creation.types'
import { resolveFulfillmentState } from '@/features/sales/utils/resolve-fulfillment-state'

/**
 * Create Order Fulfillments Data
 *
 * Creates one or more OrderFulfillment records for an order.
 *
 * - Default (no mixed): one fulfillment for all items
 * - Mixed (useMixedFulfillment=true): one fulfillment per distinct fulfillmentGroup in items,
 *   plus one default fulfillment for items without a group
 *
 * Returns a Map<fulfillmentGroup, fulfillmentId> used by createOrderItemsData
 * to assign each item to the correct fulfillment.
 *
 * The default group key '__default__' covers items without a fulfillmentGroup.
 *
 * Both channels use it (point 12): storefront orders start in preparation /
 * awaiting courier, carry the buyer's pickup or delivery notes, and digital
 * products get a DIGITAL fulfillment.
 *
 * Digital lines (sales-digital-delivery-plan.md, fase 2): an all-digital order
 * arrives with fulfillmentType DIGITAL; in a mixed one, the digital lines'
 * group (DIGITAL_FULFILLMENT_GROUP) gets its own DIGITAL fulfillment at the
 * order's branch — never a copy of the physical one's type, address or pickup
 * branch. Both start with digitalStatus PENDING until the order is charged.
 */
export async function createOrderFulfillmentsData(
  input: CreateOrderFulfillmentsDataInput
): Promise<Map<string, string>> {
  const { tx, orderId, channel, orderInput } = input
  const {
    branchId,
    pickupBranchId,
    fulfillmentType = 'PICKUP',
    deliveryAddress,
    scheduledFor,
    checkoutMode = 'PAID',
    useMixedFulfillment,
    items,
    pickupNotes,
    deliveryNotes,
  } = orderInput

  const fulfillmentBranchId =
    fulfillmentType === 'PICKUP' && pickupBranchId ? pickupBranchId : branchId
  const { status, pickupStatus, deliveryStatus } = resolveFulfillmentState(
    checkoutMode,
    fulfillmentType,
    scheduledFor,
    channel,
    fulfillmentBranchId !== branchId
  )

  const completedAt = status === 'COMPLETED' ? new Date() : null

  const baseData = {
    orderId,
    branchId: fulfillmentBranchId,
    type: fulfillmentType,
    status,
    pickupStatus: pickupStatus ?? undefined,
    deliveryStatus: deliveryStatus ?? undefined,
    scheduledFor: scheduledFor ? new Date(scheduledFor) : undefined,
    completedAt: completedAt ?? undefined,
    // Delivery fields
    ...(fulfillmentType === 'DELIVERY' && deliveryAddress
      ? { address: deliveryAddress as object }
      : {}),
    ...(fulfillmentType === 'DELIVERY' && deliveryNotes ? { deliveryNotes } : {}),
    ...(fulfillmentType === 'PICKUP' && pickupNotes ? { pickupNotes } : {}),
    ...(fulfillmentType === 'DIGITAL' ? { digitalStatus: 'PENDING' as const } : {}),
  }

  const fulfillmentMap = new Map<string, string>()

  function buildDigitalFulfillmentData() {
    const digital = resolveFulfillmentState(checkoutMode, 'DIGITAL', undefined, channel)
    return {
      orderId,
      branchId,
      type: 'DIGITAL' as const,
      status: digital.status,
      digitalStatus: 'PENDING' as const,
    }
  }

  if (!useMixedFulfillment) {
    // Single fulfillment for all items
    const fulfillment = await tx.orderFulfillment.create({ data: baseData })
    fulfillmentMap.set(FULFILLMENT_DEFAULT_GROUP, fulfillment.id)
    return fulfillmentMap
  }

  // Mixed fulfillment: collect distinct groups
  const groups = new Set<string>([FULFILLMENT_DEFAULT_GROUP])
  for (const item of items) {
    if (item.fulfillmentGroup) groups.add(item.fulfillmentGroup)
  }

  for (const group of groups) {
    const data = group === DIGITAL_FULFILLMENT_GROUP ? buildDigitalFulfillmentData() : baseData
    const fulfillment = await tx.orderFulfillment.create({ data })
    fulfillmentMap.set(group, fulfillment.id)
  }

  return fulfillmentMap
}
