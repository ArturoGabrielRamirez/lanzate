import type { PrismaTransactionClient } from '@/features/global/types';
import type { FulfillmentSubStatusField, UpdateOrderFulfillmentDataInput } from '@/features/sales/types/order-management.types';

import type { DeliveryStatus, DigitalStatus, PickupStatus } from '@prisma/client';

/**
 * Update Order Fulfillment Data
 *
 * Moves the fulfillment one step, only if it's still where the service read it
 * (M29): the where carries the order, the status and the sub-status it had, so
 * a fulfillment of another order never matches, and of two people moving it at
 * once only the first one does. Returns whether it moved.
 */
export async function updateOrderFulfillmentData(
  tx: PrismaTransactionClient,
  input: UpdateOrderFulfillmentDataInput
): Promise<boolean> {
  const { fulfillmentId, orderId, fromStatus, transition, carrier, trackingNumber } = input;
  const { status } = transition;
  const now = new Date();

  const { count } = await tx.orderFulfillment.updateMany({
    // `from` is null (never undefined) for a fulfillment created without a
    // sub-status, so the filter is never dropped
    where: { id: fulfillmentId, orderId, status: fromStatus, ...subStatusValue(transition.field, transition.from) },
    data: {
      status,
      ...subStatusValue(transition.field, transition.to),
      carrier,
      trackingNumber,
      completedAt: status === 'COMPLETED' ? now : undefined,
      cancelledAt: status === 'CANCELLED' ? now : undefined,
      startedAt: status === 'IN_PROGRESS' && fromStatus === 'PENDING' ? now : undefined,
    },
  });

  return count === 1;
}

type SubStatusValue = DeliveryStatus | PickupStatus | DigitalStatus | null;

function subStatusValue(
  field: FulfillmentSubStatusField,
  value: SubStatusValue,
): { pickupStatus: PickupStatus | null } | { deliveryStatus: DeliveryStatus | null } | { digitalStatus: DigitalStatus | null } {
  switch (field) {
    case 'pickupStatus':
      return { pickupStatus: value as PickupStatus | null };
    case 'deliveryStatus':
      return { deliveryStatus: value as DeliveryStatus | null };
    case 'digitalStatus':
      return { digitalStatus: value as DigitalStatus | null };
  }
}
