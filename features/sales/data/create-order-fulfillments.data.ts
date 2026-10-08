import { FULFILLMENT_DEFAULT_GROUP } from '@/features/sales/constants/fulfillment'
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
 */
export async function createOrderFulfillmentsData(
  input: CreateOrderFulfillmentsDataInput
): Promise<Map<string, string>> {
  const { tx, orderId, orderInput } = input
  const {
    branchId,
    pickupBranchId,
    fulfillmentType = 'PICKUP',
    deliveryAddress,
    scheduledFor,
    checkoutMode = 'PAID',
    useMixedFulfillment,
    items,
  } = orderInput

  const fulfillmentBranchId =
    fulfillmentType === 'PICKUP' && pickupBranchId ? pickupBranchId : branchId
  const { status, pickupStatus, deliveryStatus } = resolveFulfillmentState(
    checkoutMode,
    fulfillmentType,
    scheduledFor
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
  }

  const fulfillmentMap = new Map<string, string>()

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
    const fulfillment = await tx.orderFulfillment.create({ data: baseData })
    fulfillmentMap.set(group, fulfillment.id)
  }

  return fulfillmentMap
}
