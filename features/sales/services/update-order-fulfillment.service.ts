'use server'


import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import { maybeCompleteOrderLifecycle } from '@/features/sales/data/maybe-complete-order-lifecycle.data'
import { validateFulfillmentSubStatus } from '@/features/sales/services/validate-fulfillment-substatus.service'
import type { UpdateOrderFulfillmentInput } from '@/features/sales/types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { prisma } from '@/lib/prisma'

import type {
  DeliveryStatus,
  DigitalStatus,
  FulfillmentStatus,
  PickupStatus,
} from '@prisma/client'

// Forward-only transition matrices
const DELIVERY_ORDER: DeliveryStatus[] = [
  'AWAITING_COURIER',
  'IN_TRANSIT',
  'ARRIVING',
  'DELIVERED',
]
const PICKUP_ORDER: PickupStatus[] = [
  'IN_PREPARATION',
  'READY_FOR_PICKUP',
  'PICKED_UP',
]
const DIGITAL_ORDER: DigitalStatus[] = ['PENDING', 'AVAILABLE', 'DELIVERED']
const DIGITAL_OVERRIDE_ONLY: DigitalStatus[] = ['EXPIRED', 'REVOKED']

function deriveSubStatusLabel(fulfillment: {
  type: string
  deliveryStatus?: DeliveryStatus | null
  pickupStatus?: PickupStatus | null
  digitalStatus?: DigitalStatus | null
}): string | null {
  if (fulfillment.type === 'DELIVERY') return fulfillment.deliveryStatus ?? null
  if (fulfillment.type === 'PICKUP') return fulfillment.pickupStatus ?? null
  if (fulfillment.type === 'DIGITAL') return fulfillment.digitalStatus ?? null
  return null
}

function deriveFulfillmentStatus(
  type: string,
  subStatus: string | null
): FulfillmentStatus {
  if (!subStatus) return 'PENDING'

  const terminal: Record<string, string[]> = {
    DELIVERY: ['DELIVERED'],
    PICKUP: ['PICKED_UP'],
    DIGITAL: ['DELIVERED'],
  }
  const cancelled: Record<string, string[]> = {
    DIGITAL: ['EXPIRED', 'REVOKED'],
  }
  const initial: Record<string, string[]> = {
    DELIVERY: ['AWAITING_COURIER'],
    PICKUP: ['IN_PREPARATION'],
    DIGITAL: ['PENDING'],
  }

  if (terminal[type]?.includes(subStatus)) return 'COMPLETED'
  if (cancelled[type]?.includes(subStatus)) return 'CANCELLED'
  if (initial[type]?.includes(subStatus)) return 'PENDING'
  return 'IN_PROGRESS'
}

/**
 * Update Order Fulfillment Service
 *
 * Transitions fulfillment sub-status with:
 * - Type-safety via validateFulfillmentSubStatus
 * - Forward-only enforcement (backward moves require allowOverride + store owner)
 * - Automatic FulfillmentStatus derivation from sub-status
 * - OrderEvent audit trail
 * - Triggers maybeCompleteOrderLifecycle after each update
 */
export async function updateOrderFulfillmentService(
  input: UpdateOrderFulfillmentInput
): Promise<void> {
  const {
    fulfillmentId,
    deliveryStatus,
    pickupStatus,
    digitalStatus,
    allowOverride = false,
    actorUserId,
  } = input

  const fulfillment = await prisma.orderFulfillment.findUnique({
    where: { id: fulfillmentId },
    include: {
      order: {
        include: {
          store: { select: { id: true, ownerId: true } },
        },
      },
    },
  })

  if (!fulfillment) throw new Error(`Fulfillment not found: ${fulfillmentId}`)

  const { type } = fulfillment
  const isOwner = fulfillment.order.store.ownerId === actorUserId

  // Validate sub-status type alignment using existing service
  validateFulfillmentSubStatus({
    type,
    deliveryStatus: deliveryStatus ?? null,
    pickupStatus: pickupStatus ?? null,
    digitalStatus: digitalStatus ?? null,
  })

  // Determine the proposed new sub-status
  const newSubStatus =
    type === 'DELIVERY'
      ? deliveryStatus
      : type === 'PICKUP'
        ? pickupStatus
        : digitalStatus

  if (!newSubStatus) throw new Error('A sub-status value is required')

  // Check if this is an override-only digital status
  if (DIGITAL_OVERRIDE_ONLY.includes(newSubStatus as DigitalStatus)) {
    if (!allowOverride) throw new Error(`Transition to ${newSubStatus} requires allowOverride=true`)
    if (!isOwner) throw new Error('Only the store owner can use override transitions')
  } else {
    // Determine transition order and validate forward-only
    const order =
      type === 'DELIVERY'
        ? DELIVERY_ORDER
        : type === 'PICKUP'
          ? PICKUP_ORDER
          : DIGITAL_ORDER

    const currentSubStatus = deriveSubStatusLabel(fulfillment)
    const currentIndex = currentSubStatus ? order.indexOf(currentSubStatus as never) : -1
    const newIndex = order.indexOf(newSubStatus as never)

    const isForward = newIndex > currentIndex
    if (!isForward) {
      if (!allowOverride) {
        throw new Error(
          `Cannot transition from ${currentSubStatus ?? 'null'} to ${newSubStatus} without allowOverride=true`
        )
      }
      if (!isOwner) {
        throw new Error('Only the store owner can use override transitions')
      }
    }
  }

  const previousStatus = fulfillment.status
  const previousSubStatus = deriveSubStatusLabel(fulfillment)
  const newStatus = deriveFulfillmentStatus(type, newSubStatus)

  const now = new Date()

  await prisma.$transaction(async (tx) => {
    await tx.orderFulfillment.update({
      where: { id: fulfillmentId },
      data: {
        ...(type === 'DELIVERY' && { deliveryStatus }),
        ...(type === 'PICKUP' && { pickupStatus }),
        ...(type === 'DIGITAL' && { digitalStatus }),
        status: newStatus,
        ...(newStatus === 'COMPLETED' && !fulfillment.completedAt && { completedAt: now }),
        ...(newStatus === 'IN_PROGRESS' && !fulfillment.startedAt && { startedAt: now }),
      },
    })

    const eventData = createOrderEventData(fulfillment.orderId, actorUserId, {
      eventType: 'FULFILLMENT_UPDATED',
      from: { fulfillmentStatus: previousStatus, subStatus: previousSubStatus },
      to: { fulfillmentStatus: newStatus, subStatus: newSubStatus },
    })
    await tx.orderEvent.create({ data: eventData })

    await maybeCompleteOrderLifecycle(tx, fulfillment.orderId)
  })

  // Fire-and-forget activity log when fulfillment reaches terminal state
  if (newStatus === 'COMPLETED') {
    try {
      void insertActivityLog({
        userId: actorUserId,
        storeId: fulfillment.order.store.id,
        action: ACTIVITY_ACTIONS.ORDER_UPDATED,
        entityType: ENTITY_TYPES.ORDER,
        entityId: fulfillment.orderId,
        details: `Fulfillment completed – status: ${newSubStatus}`,
      })
    } catch (e) {
      console.error('[updateOrderFulfillmentService] Activity log error:', e)
    }
  }
}
