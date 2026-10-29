import { getMercadoPagoPayment } from '@/features/billing/utils/getMercadoPagoPayment'
import { mapMpStatusToOrderPaymentStatus } from '@/features/billing/utils/mapMpStatusToOrderPaymentStatus'
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import { findStoreByMpSellerUserIdData } from '@/features/marketplace/data/find-store-by-mp-seller-user-id.data'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'
import { createOrderRefundData } from '@/features/sales/data/create-order-refund.data'
import { deductOrderStockData } from '@/features/sales/data/deduct-order-stock.data'
import { findOrderPaymentByMpIdData } from '@/features/sales/data/find-order-payment-by-mp-id.data'
import { insertOrderEventData } from '@/features/sales/data/insert-order-event.data'
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data'
import { markWebhookEventErrorData } from '@/features/sales/data/mark-webhook-event-error.data'
import { markWebhookEventProcessedData } from '@/features/sales/data/mark-webhook-event-processed.data'
import { maybeCompleteOrderLifecycle } from '@/features/sales/data/maybe-complete-order-lifecycle.data'
import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import { updateOrderPaymentStatusData } from '@/features/sales/data/update-order-payment-status.data'
import { notifyOrderChargebackService } from '@/features/sales/services/notify-order-chargeback.service'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { prisma } from '@/lib/prisma'

const MP_REVERSAL_STATUSES = new Set(['refunded', 'charged_back'])

export async function processMpOrderPaymentWebhookService(
  eventId: string,
  mpPaymentId: string | number,
  mpSellerUserId?: string
): Promise<void> {
  // Split payments: each store's order payments live in that store's own
  // MercadoPago account, so the payment detail has to be fetched with the
  // seller's token, not the platform's. MercadoPago identifies the
  // collector via `user_id` on the notification URL for marketplace apps.
  let sellerAccessToken: string | undefined
  if (mpSellerUserId) {
    const connection = await findStoreByMpSellerUserIdData(mpSellerUserId)
    if (connection?.accessTokenEncrypted) {
      sellerAccessToken = decryptToken(connection.accessTokenEncrypted)
    } else {
      console.warn(
        `[Webhook] order payment: no connected store found for mp_seller_user_id=${mpSellerUserId} — falling back to the platform token`
      )
    }
  } else {
    console.warn('[Webhook] order payment: notification had no user_id — falling back to the platform token')
  }

  const mpPayment = await getMercadoPagoPayment(String(mpPaymentId), sellerAccessToken)

  const externalReference = mpPayment.external_reference ?? undefined
  const mpStatus = mpPayment.status ?? 'pending'
  const mpStatusDetail = mpPayment.status_detail ?? undefined
  const isReversal = MP_REVERSAL_STATUSES.has(mpStatus)

  let chargebackDetails: {
    storeId: string
    orderId: string
    saleNumber: number
    amount: number
    currency: string
  } | null = null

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

    if (isReversal) {
      // MercadoPago reports a refund/chargeback as a payment-level event, but
      // we never flip OrderPayment.status away from CAPTURED for this — same
      // convention as the in-app "Reembolsar" button (createOrderRefundService),
      // which also never touches it. recalculateOrderPaymentStatus sums
      // payments that are still `status: CAPTURED` minus SUCCEEDED refunds;
      // changing the enum here would drop this payment out of that sum
      // instead of surfacing it as refunded (docs/store-delete.md #50).
      if (!wasCaptured) {
        await markWebhookEventProcessedData(tx, eventId, orderPayment.id)
        return
      }

      // Idempotency: a retried webhook, or a refund already recorded manually
      // by the owner for this same payment, must not be double-counted. The
      // order lock makes this check see a refund committed an instant earlier
      // by "Reembolsar" or the MP API refund running at the same time (audit A2).
      await lockOrderForUpdateData(tx, orderPayment.orderId)
      const alreadyRefunded = await tx.orderRefund.findFirst({
        where: { orderPaymentId: orderPayment.id },
        select: { id: true },
      })
      if (alreadyRefunded) {
        await markWebhookEventProcessedData(tx, eventId, orderPayment.id)
        return
      }

      await tx.orderPayment.update({
        where: { id: orderPayment.id },
        data: { mpStatus, mpStatusDetail },
      })

      const refund = await createOrderRefundData(tx, {
        orderId: orderPayment.orderId,
        orderPaymentId: orderPayment.id,
        amount: orderPayment.amount,
        currency: orderPayment.currency,
        reason:
          mpStatus === 'charged_back'
            ? 'MercadoPago chargeback (reported via webhook)'
            : 'MercadoPago refund (reported via webhook)',
        // Lets processMpRefundService recognise this as the MP-side refund
        // (findRecordedMpRefundData) instead of recording it a second time
        metadata: { source: 'mp_webhook' },
      })

      const newPaymentStatus = await recalculateOrderPaymentStatus(tx, orderPayment.orderId)

      await insertOrderEventData(
        tx,
        createOrderEventData(orderPayment.orderId, null, {
          eventType: 'REFUNDED',
          metadata: {
            amount: refund.amount.toNumber(),
            orderPaymentId: orderPayment.id,
            paymentStatus: newPaymentStatus,
          },
        })
      )

      if (mpStatus === 'charged_back') {
        chargebackDetails = {
          storeId: orderPayment.order.storeId,
          orderId: orderPayment.orderId,
          saleNumber: orderPayment.order.saleNumber,
          amount: orderPayment.amount.toNumber(),
          currency: orderPayment.currency,
        }
      }

      await markWebhookEventProcessedData(tx, eventId, orderPayment.id)
      return
    }

    const txnStatus = mapMpStatusToOrderPaymentStatus(mpStatus)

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
      // Same deduction path as every other sale (point 11). The money already
      // moved, so missing stock never blocks the capture — it's noted on the order.
      await deductOrderStockData({
        tx,
        orderId: orderPayment.orderId,
        branchId: orderPayment.order.branchId,
        createdByUserId: null,
        tolerateShortStock: true,
        reservedOnly: true,
      })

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

      // A store can close (self-service, or force-closed after the owner's
      // account deletion grace period lapses) between a payment being
      // initiated and MercadoPago's webhook completing it — there's no
      // owner left to act on it by the time this fires. Don't block the
      // capture (the money is real and already moved), just leave a clear
      // flag on the order's timeline for whoever reviews it manually.
      const store = await tx.store.findUnique({
        where: { id: orderPayment.order.storeId },
        select: { deletedAt: true },
      })

      if (store?.deletedAt) {
        const noteEvent = createOrderEventData(orderPayment.orderId, null, {
          eventType: 'NOTE_ADDED',
          message:
            'Payment captured via MercadoPago webhook after this order\'s store was already closed — needs manual review.',
        })
        await insertOrderEventData(tx, noteEvent)
      }

      // Guest checkout orders have no authenticated user (Order.userId is
      // nullable — see migration guest_order_nullable_user_id), but
      // ActivityLog.userId is a required FK. There's no real user to
      // attribute this to, so skip the global activity log for guest
      // orders — the order's own OrderEvent timeline above already
      // records the completion regardless of guest/authenticated status.
      if (newPaymentStatus === 'PAID' && orderPayment.order.userId) {
        void (async () => {
          try {
            await insertActivityLog({
              userId: orderPayment.order.userId!,
              storeId: orderPayment.order.storeId,
              action: ACTIVITY_ACTIONS.ORDER_COMPLETED,
              entityType: ENTITY_TYPES.ORDER,
              entityId: orderPayment.orderId,
              details: 'Order marked as fully paid via MercadoPago',
              detail: { key: 'orderMarkedPaidMercadoPago' },
            })
          } catch {}
        })()
      }
    }
  }, STOCK_TRANSACTION_OPTIONS)

  if (chargebackDetails) {
    notifyOrderChargebackService(chargebackDetails).catch((e) =>
      console.error('[processMpOrderPaymentWebhookService] Chargeback notification error:', e)
    )
  }
}
