import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages';
import { createDigitalGrantsData } from '@/features/sales/data/create-digital-grants.data';
import { deductOrderStockData } from '@/features/sales/data/deduct-order-stock.data';
import {
  describeExpiredUnits,
  getUnacknowledgedExpiredUnitsData,
} from '@/features/sales/data/get-unacknowledged-expired-units.data';
import { hasSaleDeductionData } from '@/features/sales/data/has-sale-deduction.data';
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data';
import { maybeCompleteOrderLifecycle } from '@/features/sales/data/maybe-complete-order-lifecycle.data';
import { updateOrderFulfillmentData } from '@/features/sales/data/update-order-fulfillment.data';
import { sendDigitalDownloadEmailService } from '@/features/sales/services/send-digital-download-email.service';
import type { UpdateOrderFulfillmentInput } from '@/features/sales/types/order-management.types';
import type { StockWarning } from '@/features/sales/types/order-stock.types';
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data';
import { resolveFulfillmentTransition } from '@/features/sales/utils/fulfillment-transitions';
import { PosOrderError } from '@/features/sales/utils/pos-order-error';
import { prisma } from '@/lib/prisma';

import type { OrderPaymentStatus } from '@prisma/client';

/** Same "charged" as maybeCompleteOrderLifecycle: the order counts as paid. */
const CHARGED_PAYMENT_STATUSES: OrderPaymentStatus[] = ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'];

/**
 * Update Order Fulfillment Service
 *
 * Moves a fulfillment one step and logs it (M29). The fulfillment has to be of
 * this order — the action checked access on the order's store, so one of
 * another store answers "not found" — and the step has to be in
 * resolveFulfillmentTransition's table: no going back from "delivered", no
 * cancelling a pickup outside cancelling the order. Carrier and tracking only
 * travel with the dispatch.
 *
 * Handing the goods over (dispatching, picked up, delivered, or a digital
 * product turning available — D9, same rule as D7) an order that is not fully
 * charged (D7) follows "Envíos/retiros sin pago": off, it's rejected until
 * it's charged; on, it needs confirmUnpaidHandover, is noted on the order, and
 * deducts the stock then — the goods leave now, not when it's paid (a later
 * payment doesn't deduct again). The order is locked first, like charging and
 * cancelling it, so a payment at the same instant can't slip past.
 */
export async function updateOrderFulfillmentService(
  input: UpdateOrderFulfillmentInput
): Promise<void> {
  const {
    orderId,
    fulfillmentId,
    actorUserId,
    confirmExpiredHandover = false,
    confirmUnpaidHandover = false,
    carrier,
    trackingNumber,
    reason,
    ...request
  } = input;

  await prisma.$transaction(async (tx) => {
    // 1. Validate order is not cancelled — read under the lock charging and cancelling take
    await lockOrderForUpdateData(tx, orderId);
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { storeId: true, lifecycleStatus: true, paymentStatus: true, total: true, paidTotal: true },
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

    // AVAILABLE (D9): a digital product is "handed over" the instant it can be
    // downloaded, same as a pickup or a delivery leaving the store.
    const handsOver = transition.to === 'IN_TRANSIT' || transition.to === 'PICKED_UP' || transition.to === 'DELIVERED' || transition.to === 'AVAILABLE';

    // 3a. Handing over an order that isn't charged (D7): the store's setting
    // decides, the person confirms, and the stock leaves with the goods
    if (handsOver && !CHARGED_PAYMENT_STATUSES.includes(order.paymentStatus)) {
      const amountDue = Math.max(0, order.total.minus(order.paidTotal).toNumber());
      const settings = await tx.storeCheckoutSettings.findUnique({
        where: { storeId: order.storeId },
        select: { payLaterEnabled: true },
      });
      // No settings row yet: the column's default (on), like getCheckoutSettingsData
      const payLaterEnabled = settings?.payLaterEnabled ?? true;
      if (!payLaterEnabled) {
        throw new PosOrderError(ORDER_ERROR_MESSAGES.UNPAID_HANDOVER_NOT_ALLOWED, { amount: amountDue });
      }
      if (!confirmUnpaidHandover) {
        throw new PosOrderError(ORDER_ERROR_MESSAGES.UNPAID_HANDOVER_CONFIRMATION_REQUIRED, {
          amount: amountDue,
          step: transition.to,
        });
      }

      // Before the expired-lots question below, so it sees the expired units taken here.
      // The goods are in the cashier's hand: missing stock never rejects it (M6 mode)
      let handoverWarnings: StockWarning[] = [];
      if (!(await hasSaleDeductionData(tx, orderId))) {
        const warnings = await deductOrderStockData({ tx, orderId, createdByUserId: actorUserId, offlineReplay: true });
        // The offline-replay notes come back instead of being written: keep them on the order
        handoverWarnings = warnings.filter((w) => w.code === 'STOCK_SHORT' || w.code === 'RESERVATIONS_UNCOVERED');
      }

      await tx.orderEvent.create({
        data: createOrderEventData(orderId, actorUserId, {
          eventType: 'NOTE_ADDED',
          message: 'Handed over without being fully charged.',
          metadata: {
            unpaidHandover: true,
            amountDue,
            step: transition.to,
            ...(handoverWarnings.length > 0 ? { stockWarnings: handoverWarnings } : {}),
          },
        }),
      });
    }

    // 3b. Handing the goods over (M10): units from expired lots nobody in the
    // store confirmed (a Mercado Pago payment, say) are asked about now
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

    // 4b. "Hacer disponible" by hand (an order not fully charged, D9): the
    // buyer gets the same download permits as when the payment releases it
    // (sales-digital-delivery-plan.md, fase 3)
    if (transition.to === 'AVAILABLE') await createDigitalGrantsData(tx, fulfillmentId);

    // 5. Log the event
    await tx.orderEvent.create({
      data: createOrderEventData(orderId, actorUserId, {
        eventType: 'FULFILLMENT_UPDATED',
        from: { fulfillmentStatus: currentFulfillment.status, subStatus: transition.from },
        to: { fulfillmentStatus: transition.status, subStatus: transition.to },
      }),
    });

    // 5b. Optional note on this move (e.g. why a delivery "volvió al local",
    // M29 resto) — its own NOTE_ADDED, not deduplicated in the timeline like
    // FULFILLMENT_UPDATED is, so the reason stays visible even after later moves
    if (reason?.trim()) {
      await tx.orderEvent.create({
        data: createOrderEventData(orderId, actorUserId, {
          eventType: 'NOTE_ADDED',
          message: reason.trim(),
          metadata: { fulfillmentMoveReason: { fulfillmentId, toSubStatus: transition.to } },
        }),
      });
    }

    // 6. Try to complete order if this was the last pending step
    await maybeCompleteOrderLifecycle(tx, orderId);
  }, STOCK_TRANSACTION_OPTIONS);

  // "Hacer disponible": the buyer gets the download links (fase 3)
  if (request.digitalStatus === 'AVAILABLE') await sendDigitalDownloadEmailService(orderId);
}
