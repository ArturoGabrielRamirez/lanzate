import { getMercadoPagoPayment } from '@/features/billing/utils/getMercadoPagoPayment'
import { mapMpStatusToOrderPaymentStatus } from '@/features/billing/utils/mapMpStatusToOrderPaymentStatus'
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import { consumeOrderReservations } from '@/features/sales/data/consume-order-reservations.data'
import { findOrderPaymentByMpIdData } from '@/features/sales/data/find-order-payment-by-mp-id.data'
import { insertOrderEventData } from '@/features/sales/data/insert-order-event.data'
import { markWebhookEventErrorData } from '@/features/sales/data/mark-webhook-event-error.data'
import { markWebhookEventProcessedData } from '@/features/sales/data/mark-webhook-event-processed.data'
import { maybeCompleteOrderLifecycle } from '@/features/sales/data/maybe-complete-order-lifecycle.data'
import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import { updateOrderPaymentStatusData } from '@/features/sales/data/update-order-payment-status.data'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { prisma } from '@/lib/prisma'

export async function processMpOrderPaymentWebhookService(
  eventId: string,
  mpPaymentId: string | number
): Promise<void> {
  const mpPayment = await getMercadoPagoPayment(String(mpPaymentId))

  const externalReference = mpPayment.external_reference ?? undefined
  const mpStatus = mpPayment.status ?? 'pending'
  const mpStatusDetail = mpPayment.status_detail ?? undefined
  const txnStatus = mapMpStatusToOrderPaymentStatus(mpStatus)

  await prisma.$transaction(async (tx) => {
    const orderPayment = await findOrderPaymentByMpIdData(tx, String(mpPaymentId), externalReference)

    if (!orderPayment) {
      await markWebhookEventErrorData(
        tx,
        eventId,
        `OrderPayment not found for mpPaymentId=${String(mpPaymentId)}`
      )
      return
    }

    const wasCaptured = orderPayment.status === 'CAPTURED'

    await updateOrderPaymentStatusData(tx, orderPayment.id, {
      mpPaymentId: orderPayment.mpPaymentId ?? String(mpPaymentId),
      mpStatus,
      mpStatusDetail,
      status: txnStatus,
      ...(txnStatus === 'CAPTURED' && {
        paidAt: new Date(mpPayment.date_approved ?? Date.now()),
      }),
    })

    await markWebhookEventProcessedData(tx, eventId, orderPayment.id)

    if (txnStatus === 'CAPTURED' && !wasCaptured) {
      await consumeOrderReservations(tx, orderPayment.orderId)

      const orderBefore = orderPayment.order
      const newPaymentStatus = await recalculateOrderPaymentStatus(tx, orderPayment.orderId)
      await maybeCompleteOrderLifecycle(tx, orderPayment.orderId)

      const eventData = createOrderEventData(orderPayment.orderId, null, {
        eventType: 'PAYMENT_UPDATED',
        from: {
          paymentStatus: orderBefore.paymentStatus,
          paidTotal: orderBefore.paidTotal.toNumber(),
        },
        to: {
          paymentStatus: newPaymentStatus,
          paidTotal: orderBefore.total.toNumber(),
        },
      })

      await insertOrderEventData(tx, eventData)

      if (newPaymentStatus === 'PAID') {
        void (async () => {
          try {
            await insertActivityLog({
              userId: orderPayment.order.userId,
              storeId: orderPayment.order.storeId,
              action: ACTIVITY_ACTIONS.ORDER_COMPLETED,
              entityType: ENTITY_TYPES.ORDER,
              entityId: orderPayment.orderId,
              details: 'Order marked as fully paid via MercadoPago',
            })
          } catch {}
        })()
      }
    }
  })
}
