import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages';
import {
  describeExpiredUnits,
  getUnacknowledgedExpiredUnitsData,
} from '@/features/sales/data/get-unacknowledged-expired-units.data';
import { maybeCompleteOrderLifecycle } from '@/features/sales/data/maybe-complete-order-lifecycle.data';
import { updateOrderFulfillmentData } from '@/features/sales/data/update-order-fulfillment.data';
import { validateFulfillmentSubStatus } from '@/features/sales/services/validate-fulfillment-substatus.service';
import type { UpdateOrderFulfillmentInput } from '@/features/sales/types/order-management.types';
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data';
import { PosOrderError } from '@/features/sales/utils/pos-order-error';
import { prisma } from '@/lib/prisma';

/**
 * Update Order Fulfillment Service
 *
 * Orchestrates the fulfillment update, validates transitions, and logs events.
 */
export async function updateOrderFulfillmentService(
  input: UpdateOrderFulfillmentInput
): Promise<void> {
  const { orderId, actorUserId, confirmExpiredHandover = false, ...updateFields } = input;

  await prisma.$transaction(async (tx) => {
    // 1. Validate order is not cancelled
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { lifecycleStatus: true },
    });

    if (!order) throw new Error(`Order not found: ${orderId}`);
    if (order.lifecycleStatus === 'CANCELLED') {
      throw new Error('Cannot update fulfillment of a cancelled order');
    }

    // 2. Fetch current fulfillment state
    const currentFulfillment = await tx.orderFulfillment.findUnique({
      where: { id: input.fulfillmentId },
      select: { type: true, status: true, deliveryStatus: true, pickupStatus: true, digitalStatus: true },
    });

    if (!currentFulfillment) throw new Error('Fulfillment not found');

    // 3. Validate sub-status coherence (only when sub-status fields are being set)
    const nextDeliveryStatus = updateFields.deliveryStatus ?? currentFulfillment.deliveryStatus;
    const nextPickupStatus   = updateFields.pickupStatus   ?? currentFulfillment.pickupStatus;
    const nextDigitalStatus  = updateFields.digitalStatus  ?? currentFulfillment.digitalStatus;

    if (nextDeliveryStatus || nextPickupStatus || nextDigitalStatus) {
      validateFulfillmentSubStatus({
        type:           currentFulfillment.type,
        deliveryStatus: nextDeliveryStatus,
        pickupStatus:   nextPickupStatus,
        digitalStatus:  nextDigitalStatus,
      });
    }

    // 3b. Handing the goods over (M10): units from expired lots nobody in the
    // store confirmed (a Mercado Pago payment, say) are asked about now
    const handsOver =
      updateFields.deliveryStatus === 'IN_TRANSIT' ||
      (updateFields.status === 'COMPLETED' && (updateFields.pickupStatus === 'PICKED_UP' || updateFields.deliveryStatus === 'DELIVERED'));
    if (handsOver) {
      const expiredUnits = await getUnacknowledgedExpiredUnitsData(tx, orderId);
      if (expiredUnits.length > 0) {
        if (!confirmExpiredHandover) {
          throw new PosOrderError(ORDER_ERROR_MESSAGES.EXPIRED_HANDOVER_CONFIRMATION_REQUIRED, {
            products: describeExpiredUnits(expiredUnits),
          });
        }
        await tx.orderEvent.create({
          data: createOrderEventData(orderId, actorUserId, {
            eventType: 'NOTE_ADDED',
            message: 'Expired units acknowledged when handing the order over.',
            metadata: { expiredUnitsAcknowledged: true, units: expiredUnits },
          }),
        });
      }
    }

    // 4. Core update
    await updateOrderFulfillmentData(tx, updateFields);

    // 5. Log the event
    const fromSubStatus =
      currentFulfillment.deliveryStatus ??
      currentFulfillment.pickupStatus ??
      currentFulfillment.digitalStatus ??
      null;

    const toSubStatus =
      updateFields.deliveryStatus ??
      updateFields.pickupStatus ??
      updateFields.digitalStatus ??
      null;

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
        },
      }),
    });

    // 6. Try to complete order if this was the last pending step
    await maybeCompleteOrderLifecycle(tx, orderId);
  }, STOCK_TRANSACTION_OPTIONS);
}
