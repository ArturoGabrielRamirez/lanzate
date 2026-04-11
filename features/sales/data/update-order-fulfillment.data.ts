import type { PrismaTransactionClient } from '@/features/global/types';
import type { UpdateOrderFulfillmentInput } from '@/features/sales/types/order-management.types';

/**
 * Update Order Fulfillment Data
 * 
 * Direct persistence of fulfillment status and metadata (tracking, carrier).
 */
export async function updateOrderFulfillmentData(
  tx: PrismaTransactionClient,
  input: Omit<UpdateOrderFulfillmentInput, 'orderId' | 'actorUserId' | 'allowOverride'>
): Promise<void> {
  const { fulfillmentId, status, deliveryStatus, pickupStatus, digitalStatus, carrier, trackingNumber } = input;

  await tx.orderFulfillment.update({
    where: { id: fulfillmentId },
    data: {
      status,
      deliveryStatus,
      pickupStatus,
      digitalStatus,
      carrier,
      trackingNumber,
      completedAt:  status === 'COMPLETED'   ? new Date() : undefined,
      cancelledAt:  status === 'CANCELLED'   ? new Date() : undefined,
      startedAt:    status === 'IN_PROGRESS' ? new Date() : undefined,
    },
  });
}
