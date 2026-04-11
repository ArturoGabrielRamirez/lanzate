import { maybeCompleteOrderLifecycle } from '@/features/sales/data/maybe-complete-order-lifecycle.data';
import { updateOrderFulfillmentData } from '@/features/sales/data/update-order-fulfillment.data';
import type { UpdateOrderFulfillmentInput } from '@/features/sales/types/order-management.types';
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data';
import { prisma } from '@/lib/prisma';

/**
 * Update Order Fulfillment Service
 * 
 * Orchestrates the fulfillment update, validates transitions, and logs events.
 */
export async function updateOrderFulfillmentService(
  input: UpdateOrderFulfillmentInput
): Promise<void> {
  const { orderId, actorUserId, ...updateFields } = input;

  await prisma.$transaction(async (tx) => {
    // 1. Fetch current status for the event Log
    const currentFulfillment = await tx.orderFulfillment.findUnique({
      where: { id: input.fulfillmentId },
      select: { status: true, deliveryStatus: true, pickupStatus: true }
    });

    if (!currentFulfillment) throw new Error('Fulfillment not found');

    // 2. Core update
    await updateOrderFulfillmentData(tx, updateFields);

    // 3. Log the event
    const fromSubStatus = currentFulfillment.deliveryStatus ?? currentFulfillment.pickupStatus ?? null;
    const toSubStatus = updateFields.deliveryStatus ?? updateFields.pickupStatus ?? updateFields.digitalStatus ?? null;

    await tx.orderEvent.create({
      data: createOrderEventData(orderId, actorUserId, {
        eventType: 'FULFILLMENT_UPDATED',
        from: {
          fulfillmentStatus: currentFulfillment.status,
          subStatus: fromSubStatus as string | null,
        },
        to: {
          fulfillmentStatus: updateFields.status ?? currentFulfillment.status,
          subStatus: toSubStatus as string | null,
        }
      })
    });

    // 4. Try to complete order if this was the last pending step
    await maybeCompleteOrderLifecycle(tx, orderId);
  });
}
