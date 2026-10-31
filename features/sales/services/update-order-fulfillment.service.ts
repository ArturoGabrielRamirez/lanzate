import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages';
import {
  describeExpiredUnits,
  getUnacknowledgedExpiredUnitsData,
} from '@/features/sales/data/get-unacknowledged-expired-units.data';
import { maybeCompleteOrderLifecycle } from '@/features/sales/data/maybe-complete-order-lifecycle.data';
import { updateOrderFulfillmentData } from '@/features/sales/data/update-order-fulfillment.data';
import type { UpdateOrderFulfillmentInput } from '@/features/sales/types/order-management.types';
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data';
import { resolveFulfillmentTransition } from '@/features/sales/utils/fulfillment-transitions';
import { PosOrderError } from '@/features/sales/utils/pos-order-error';
import { prisma } from '@/lib/prisma';

/**
 * Update Order Fulfillment Service
 *
 * Moves a fulfillment one step and logs it (M29). The fulfillment has to be of
 * this order — the action checked access on the order's store, so one of
 * another store answers "not found" — and the step has to be in
 * resolveFulfillmentTransition's table: no going back from "delivered", no
 * cancelling a pickup outside cancelling the order. Carrier and tracking only
 * travel with the dispatch.
 */
export async function updateOrderFulfillmentService(
  input: UpdateOrderFulfillmentInput
): Promise<void> {
  const { orderId, fulfillmentId, actorUserId, confirmExpiredHandover = false, carrier, trackingNumber, ...request } = input;

  await prisma.$transaction(async (tx) => {
    // 1. Validate order is not cancelled
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { lifecycleStatus: true },
    });

    if (!order) throw new PosOrderError(ORDER_ERROR_MESSAGES.NOT_FOUND);
    if (order.lifecycleStatus === 'CANCELLED') {
      throw new PosOrderError(ORDER_ERROR_MESSAGES.CANCELLED_ORDER_FULFILLMENT);
    }

    // 2. Fetch current fulfillment state — of this order only
    const currentFulfillment = await tx.orderFulfillment.findFirst({
      where: { id: fulfillmentId, orderId },
      select: { type: true, status: true, deliveryStatus: true, pickupStatus: true, digitalStatus: true },
    });

    if (!currentFulfillment) throw new PosOrderError(ORDER_ERROR_MESSAGES.NOT_FOUND);

    // 3. The step has to be allowed from where it is now
    const transition = resolveFulfillmentTransition(currentFulfillment, request);
    const tracksDispatch = carrier !== undefined || trackingNumber !== undefined;
    if (!transition || (tracksDispatch && transition.to !== 'IN_TRANSIT')) {
      throw new PosOrderError(ORDER_ERROR_MESSAGES.FULFILLMENT_TRANSITION_NOT_ALLOWED);
    }

    // 3b. Handing the goods over (M10): units from expired lots nobody in the
    // store confirmed (a Mercado Pago payment, say) are asked about now
    const handsOver = transition.to === 'IN_TRANSIT' || transition.to === 'PICKED_UP' || transition.to === 'DELIVERED';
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

    // 4. Core update — only if nobody moved it since step 2
    const moved = await updateOrderFulfillmentData(tx, {
      fulfillmentId,
      orderId,
      fromStatus: currentFulfillment.status,
      transition,
      carrier,
      trackingNumber,
    });
    if (!moved) throw new PosOrderError(ORDER_ERROR_MESSAGES.FULFILLMENT_CHANGED);

    // 5. Log the event
    await tx.orderEvent.create({
      data: createOrderEventData(orderId, actorUserId, {
        eventType: 'FULFILLMENT_UPDATED',
        from: { fulfillmentStatus: currentFulfillment.status, subStatus: transition.from },
        to: { fulfillmentStatus: transition.status, subStatus: transition.to },
      }),
    });

    // 6. Try to complete order if this was the last pending step
    await maybeCompleteOrderLifecycle(tx, orderId);
  }, STOCK_TRANSACTION_OPTIONS);
}
