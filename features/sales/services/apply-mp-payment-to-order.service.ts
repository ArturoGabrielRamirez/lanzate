import { Prisma } from '@prisma/client'

import { mapMpStatusToOrderPaymentStatus } from '@/features/billing/utils/mapMpStatusToOrderPaymentStatus'
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service'
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import type { PrismaTransactionClient } from '@/features/global/types'
import { MP_QR_EXTERNAL_REFERENCE_PREFIX } from '@/features/marketplace/constants/pos-qr.constants'
import { fireNotification } from '@/features/notifications/utils/fire-notification'
import { deductOrderStockData } from '@/features/sales/data/deduct-order-stock.data'
import { findOrderPaymentForMpPaymentData } from '@/features/sales/data/find-order-payment-for-mp-payment.data'
import { describeExpiredUnits } from '@/features/sales/data/get-unacknowledged-expired-units.data'
import { hasSaleDeductionData } from '@/features/sales/data/has-sale-deduction.data'
import { insertOrderEventData } from '@/features/sales/data/insert-order-event.data'
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data'
import { markWebhookEventErrorData } from '@/features/sales/data/mark-webhook-event-error.data'
import { markWebhookEventProcessedData } from '@/features/sales/data/mark-webhook-event-processed.data'
import { maybeCompleteOrderLifecycle } from '@/features/sales/data/maybe-complete-order-lifecycle.data'
import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import { recordMpRefundsData } from '@/features/sales/data/record-mp-refunds.data'
import { notifyOrderChargebackService } from '@/features/sales/services/notify-order-chargeback.service'
import { sendDigitalDownloadEmailService } from '@/features/sales/services/send-digital-download-email.service'
import type { ApplyMpPaymentInput, ApplyMpPaymentOutcome, MpPaymentIssue, OrderChargebackDetails } from '@/features/sales/types/webhook.types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { prisma } from '@/lib/prisma'

const toCents = (value: Prisma.Decimal | number) => Math.round(Number(value) * 100)
const fromCents = (cents: number) => new Prisma.Decimal(cents).div(100)

/** MP sent a currency and it isn't the order's: the payment is never recorded (C2.3). */
const isOtherCurrency = (mpCurrency: string | null | undefined, currency: string) => !!mpCurrency && mpCurrency !== currency

/** A payment issue is noted (and notified) once per MP payment, however many times it is re-applied. */
async function hasPaymentIssueNote(tx: PrismaTransactionClient, orderId: string, issue: MpPaymentIssue) {
  const notes = await tx.orderEvent.findMany({
    where: { orderId, type: 'NOTE_ADDED' },
    select: { metadata: true },
  })
  return notes.some((note) => {
    const issues = (note.metadata as { paymentIssues?: MpPaymentIssue[] } | null)?.paymentIssues
    return Array.isArray(issues) && issues.some((i) => i.code === issue.code && i.mpPaymentId === issue.mpPaymentId)
  })
}

async function notePaymentIssue(tx: PrismaTransactionClient, orderId: string, issue: MpPaymentIssue): Promise<boolean> {
  if (await hasPaymentIssueNote(tx, orderId, issue)) return false
  await insertOrderEventData(
    tx,
    createOrderEventData(orderId, null, {
      eventType: 'NOTE_ADDED',
      message: `MercadoPago payment ${issue.mpPaymentId} needs review: ${issue.code}.`,
      metadata: { paymentIssues: [issue] },
    }),
  )
  return true
}

/**
 * Apply a MercadoPago payment to the store's order it belongs to (block 1).
 *
 * The one place that turns "MercadoPago says payment X is in state Y" into
 * order changes. The webhook, the scheduled reconciliation and the
 * "Verificar pago" button all call it, so they apply exactly the same rules:
 *
 * - The payment must be collected by the store's own account and match an
 *   order of that store (audit C2.2) — otherwise nothing is touched.
 * - POS QR payments (`pos:` reference) are left to the POS, which verifies
 *   them when it creates the sale.
 * - Under the order lock (two notifications of the same payment arrive
 *   together), the payment row is re-read before deciding anything.
 * - A captured payment never goes back to failed/pending because of another
 *   attempt's notification, and the approved attempt's id is the one kept (A4).
 * - A second approved payment on an already-paid order is recorded too, with
 *   a note to refund one; the amount recorded is what MercadoPago actually
 *   charged; another currency is not recorded, neither on the first payment
 *   nor on a second one (C2.3, A4). The owner and whoever
 *   can update orders are notified.
 * - Refunds are taken from MercadoPago's refunded total, so partial refunds
 *   from the MercadoPago panel are recorded and nothing is counted twice (M19),
 *   one row per MP refund id when MP lists them (A1-MP, recordMpRefundsData).
 */
export async function applyMpPaymentToOrderService(input: ApplyMpPaymentInput): Promise<ApplyMpPaymentOutcome> {
  const { storeId, mpSellerUserId, mpPayment, eventId } = input
  const mpPaymentId = String(mpPayment.id)
  const externalReference = mpPayment.external_reference ?? null

  if (mpPayment.collector_id != null && String(mpPayment.collector_id) !== mpSellerUserId) {
    console.warn(`[applyMpPayment] payment ${mpPaymentId} collected by ${mpPayment.collector_id}, not store ${storeId}'s account`)
    if (eventId) await markWebhookEventErrorData(prisma, eventId, 'Payment collected by another MercadoPago account')
    return { kind: 'foreign' }
  }

  // A POS QR payment only matches by its exact id: once the POS recorded the
  // sale, its refunds and chargebacks apply like any other; before that, the
  // POS verifies it itself when it creates the sale.
  const isPosPayment = externalReference?.startsWith(`${MP_QR_EXTERNAL_REFERENCE_PREFIX}:`) ?? false
  const match = await findOrderPaymentForMpPaymentData(prisma, {
    storeId,
    mpPaymentId,
    externalReference: isPosPayment ? null : externalReference,
  })
  if (!match && isPosPayment) {
    if (eventId) await markWebhookEventErrorData(prisma, eventId, 'POS QR payment — verified by the POS when the sale is created')
    return { kind: 'pos' }
  }
  if (match === 'OTHER_STORE') {
    console.warn(`[applyMpPayment] payment ${mpPaymentId} belongs to another store's order — ignored`)
    if (eventId) await markWebhookEventErrorData(prisma, eventId, "Payment belongs to another store's order")
    return { kind: 'foreign' }
  }
  if (!match) {
    if (eventId) await markWebhookEventErrorData(prisma, eventId, `No order of store ${storeId} matches payment ${mpPaymentId}`)
    return { kind: 'not_found' }
  }

  const issues: { orderId: string; saleNumber: number; issue: MpPaymentIssue }[] = []
  let chargeback: OrderChargebackDetails | null = null
  let paidOrder: { orderId: string; saleNumber: number; total: number } | null = null
  let expiredUnitsOrder: { orderId: string; saleNumber: number; products: string } | null = null
  // Closed shifts that got an MP_REVERSAL adjustment (cash registers, spec 4.11)
  const reversalAdjustments: { shiftId: string; orderId: string }[] = []

  const outcome = await prisma.$transaction(async (tx): Promise<ApplyMpPaymentOutcome> => {
    await lockOrderForUpdateData(tx, match.orderId)
    const row = await tx.orderPayment.findUniqueOrThrow({ where: { id: match.orderPaymentId }, include: { order: true } })
    const order = row.order
    const result = (kind: 'applied' | 'unchanged') => ({ kind, orderId: order.id, orderPaymentId: row.id })
    const finish = async (kind: 'applied' | 'unchanged') => {
      if (eventId) await markWebhookEventProcessedData(tx, eventId, row.id)
      return result(kind)
    }
    const noteIssue = async (issue: MpPaymentIssue) => {
      if (await notePaymentIssue(tx, order.id, issue)) issues.push({ orderId: order.id, saleNumber: order.saleNumber, issue })
    }

    const mpStatus = mpPayment.status
    const isThisPayment = row.mpPaymentId === mpPaymentId

    // ── Refunds and chargebacks (M19, A1-MP) ─────────────────────────────────
    const refundedCents = toCents(mpPayment.transaction_amount_refunded ?? 0)
    const isReversal = mpStatus === 'refunded' || mpStatus === 'charged_back'
    if (isReversal || refundedCents > 0) {
      if (!isThisPayment || row.status !== 'CAPTURED') {
        // A reversal on an attempt that was never captured here: nothing to give back
        if (isReversal) return finish('unchanged')
      } else {
        const { closedPending, recordedCents, reversalShiftIds } = await recordMpRefundsData(tx, {
          orderId: order.id,
          orderPaymentId: row.id,
          paymentAmount: row.amount,
          currency: row.currency,
          mpStatus,
          refundedCents,
          mpRefunds: mpPayment.refunds ?? [],
        })
        for (const shiftId of reversalShiftIds) reversalAdjustments.push({ shiftId, orderId: order.id })

        if (closedPending || recordedCents > 0) {
          await tx.orderPayment.update({
            where: { id: row.id },
            data: { mpStatus, mpStatusDetail: mpPayment.status_detail ?? null },
          })
          const newPaymentStatus = await recalculateOrderPaymentStatus(tx, order.id)
          if (recordedCents > 0) {
            await insertOrderEventData(
              tx,
              createOrderEventData(order.id, null, {
                eventType: 'REFUNDED',
                metadata: { amount: recordedCents / 100, orderPaymentId: row.id, paymentStatus: newPaymentStatus },
              }),
            )
          }
          if (mpStatus === 'charged_back' && recordedCents > 0) {
            chargeback = {
              storeId: order.storeId,
              orderId: order.id,
              saleNumber: order.saleNumber,
              amount: recordedCents / 100,
              currency: row.currency,
            }
          }
          return finish('applied')
        }
        // Partially refunded but already recorded: nothing else changes for an approved payment
        return finish('unchanged')
      }
    }

    const txnStatus = mapMpStatusToOrderPaymentStatus(mpStatus)
    const takesOverRow = !row.mpPaymentId || isThisPayment || row.status !== 'CAPTURED'

    // ── Another attempt on a row that is already paid (A4, decision 2) ───────
    if (!takesOverRow) {
      if (txnStatus !== 'CAPTURED') return finish('unchanged')

      const already = await tx.orderPayment.findUnique({ where: { mpPaymentId }, select: { id: true } })
      if (already) return finish('unchanged')

      // Another currency is not added to what the order collected: noted only
      if (isOtherCurrency(mpPayment.currency_id, row.currency)) {
        await noteIssue({ code: 'CURRENCY_MISMATCH', mpPaymentId, received: mpPayment.transaction_amount, currency: mpPayment.currency_id })
        return finish('unchanged')
      }

      await tx.orderPayment.create({
        data: {
          orderId: order.id,
          method: 'MERCADOPAGO',
          provider: row.provider,
          status: 'CAPTURED',
          amount: new Prisma.Decimal(mpPayment.transaction_amount),
          currency: row.currency,
          paidAt: new Date(mpPayment.date_approved ?? Date.now()),
          mpPaymentId,
          mpPreferenceId: row.mpPreferenceId,
          mpExternalReference: externalReference,
          mpStatus,
          mpStatusDetail: mpPayment.status_detail ?? null,
        },
      })
      const newPaymentStatus = await recalculateOrderPaymentStatus(tx, order.id)
      const after = await tx.order.findUniqueOrThrow({ where: { id: order.id }, select: { paidTotal: true } })
      await insertOrderEventData(
        tx,
        createOrderEventData(order.id, null, {
          eventType: 'PAYMENT_UPDATED',
          from: { paymentStatus: order.paymentStatus, paidTotal: order.paidTotal.toNumber() },
          to: { paymentStatus: newPaymentStatus, paidTotal: after.paidTotal.toNumber() },
        }),
      )
      await noteIssue({ code: 'DUPLICATE_PAYMENT', mpPaymentId, received: mpPayment.transaction_amount, currency: row.currency })
      return finish('applied')
    }

    // A captured payment never goes back because of a later notification
    if (row.status === 'CAPTURED') return finish('unchanged')

    if (txnStatus !== 'CAPTURED') {
      if (row.mpPaymentId === mpPaymentId && row.status === txnStatus && row.mpStatus === mpStatus) return finish('unchanged')
      await tx.orderPayment.update({
        where: { id: row.id },
        data: { mpPaymentId, mpStatus, mpStatusDetail: mpPayment.status_detail ?? null, status: txnStatus },
      })
      return finish('applied')
    }

    // ── Approved: capture it ────────────────────────────────────────────────
    if (isOtherCurrency(mpPayment.currency_id, row.currency)) {
      await tx.orderPayment.update({
        where: { id: row.id },
        data: { mpPaymentId, mpStatus, mpStatusDetail: mpPayment.status_detail ?? null },
      })
      await noteIssue({ code: 'CURRENCY_MISMATCH', mpPaymentId, received: mpPayment.transaction_amount, currency: mpPayment.currency_id })
      return finish('unchanged')
    }

    const receivedCents = toCents(mpPayment.transaction_amount)
    // What the order still owed before this payment (read under the lock). A
    // link made for an older balance — paid in the store meanwhile, or its
    // expiry didn't reach Mercado Pago in time — matches its own row, so only
    // the order's balance shows it was charged twice (A5). A cancelled order
    // already gets PAID_AFTER_CANCEL.
    const balanceCents = Math.max(0, toCents(order.total) - toCents(order.paidTotal))
    if (order.lifecycleStatus !== 'CANCELLED' && receivedCents > balanceCents) {
      await noteIssue({
        code: 'OVERPAID',
        mpPaymentId,
        expected: balanceCents / 100,
        received: mpPayment.transaction_amount,
        currency: row.currency,
      })
    } else if (receivedCents !== toCents(row.amount)) {
      await noteIssue({
        code: 'AMOUNT_MISMATCH',
        mpPaymentId,
        expected: row.amount.toNumber(),
        received: mpPayment.transaction_amount,
        currency: row.currency,
      })
    }

    await tx.orderPayment.update({
      where: { id: row.id },
      data: {
        mpPaymentId,
        mpStatus,
        mpStatusDetail: mpPayment.status_detail ?? null,
        status: 'CAPTURED',
        amount: fromCents(receivedCents),
        paidAt: new Date(mpPayment.date_approved ?? Date.now()),
      },
    })

    // Other links of the order that were never used stop being "pending":
    // the reconciliation no longer checks them (block 2)
    await tx.orderPayment.updateMany({
      where: { orderId: order.id, method: 'MERCADOPAGO', status: 'PENDING', mpPaymentId: null, id: { not: row.id } },
      data: { status: 'CANCELLED' },
    })

    if (order.lifecycleStatus === 'CANCELLED') {
      // Paid after the order was cancelled (M23): the money is in, so the
      // payment is recorded, but nothing leaves the stock — its reservation
      // was already released. The owner decides: refund it or reopen the order.
      await noteIssue({ code: 'PAID_AFTER_CANCEL', mpPaymentId, received: mpPayment.transaction_amount, currency: row.currency })
    } else if (!(await hasSaleDeductionData(tx, order.id))) {
      // Same deduction path as every other sale (point 11). The money already
      // moved, so missing stock never blocks the capture — it's noted on the
      // order. Skipped when the sale already deducted (paid in the store at the
      // same time, M2): the order lock above makes that check reliable.
      const stockWarnings = await deductOrderStockData({
        tx,
        orderId: order.id,
        createdByUserId: null,
        tolerateShortStock: true,
        reservedOnly: true,
      })
      // Nobody in the store saw them (M10): tell the store before it hands the order over
      const expired = stockWarnings.filter((w) => w.code === 'EXPIRED_UNITS_SOLD')
      if (expired.length > 0) {
        expiredUnitsOrder = { orderId: order.id, saleNumber: order.saleNumber, products: describeExpiredUnits(expired) }
      }
    }

    const newPaymentStatus = await recalculateOrderPaymentStatus(tx, order.id)
    if (order.lifecycleStatus !== 'CANCELLED') await maybeCompleteOrderLifecycle(tx, order.id)
    if (newPaymentStatus === 'PAID' && order.channel === 'STOREFRONT' && order.lifecycleStatus !== 'CANCELLED') {
      paidOrder = { orderId: order.id, saleNumber: order.saleNumber, total: order.total.toNumber() }
    }
    const after = await tx.order.findUniqueOrThrow({ where: { id: order.id }, select: { paidTotal: true } })
    await insertOrderEventData(
      tx,
      createOrderEventData(order.id, null, {
        eventType: 'PAYMENT_UPDATED',
        from: { paymentStatus: order.paymentStatus, paidTotal: order.paidTotal.toNumber() },
        to: { paymentStatus: newPaymentStatus, paidTotal: after.paidTotal.toNumber() },
      }),
    )

    // A store can close between a payment being initiated and MercadoPago
    // completing it. Don't block the capture (the money is real), just leave
    // a clear flag on the order's timeline for whoever reviews it manually.
    const store = await tx.store.findUnique({ where: { id: order.storeId }, select: { deletedAt: true } })
    if (store?.deletedAt) {
      await insertOrderEventData(
        tx,
        createOrderEventData(order.id, null, {
          eventType: 'NOTE_ADDED',
          message: "Payment captured via MercadoPago webhook after this order's store was already closed — needs manual review.",
        }),
      )
    }

    // Guest orders have no user to attribute the activity log to (its userId
    // is a required FK); the order's own timeline above records it anyway.
    if (newPaymentStatus === 'PAID' && order.userId) {
      const userId = order.userId
      void insertActivityLog({
        userId,
        storeId: order.storeId,
        action: ACTIVITY_ACTIONS.ORDER_COMPLETED,
        entityType: ENTITY_TYPES.ORDER,
        entityId: order.id,
        details: 'Order marked as fully paid via MercadoPago',
        detail: { key: 'orderMarkedPaidMercadoPago' },
      }).catch(() => {})
    }

    return finish('applied')
  }, STOCK_TRANSACTION_OPTIONS)

  for (const { orderId, saleNumber, issue } of issues) {
    fireNotification({
      storeId,
      type: 'ORDER_PAYMENT_ISSUE',
      payload: {
        orderId,
        orderNumber: String(saleNumber),
        issue: issue.code,
        expected: issue.expected ?? null,
        received: issue.received ?? null,
        currency: issue.currency ?? null,
      },
      permission: 'can_update_orders',
    })
  }

  // An online order just got fully paid (M23): the owner hears about it
  const paid = paidOrder as { orderId: string; saleNumber: number; total: number } | null
  // Fully paid: its digital products were released in the transaction (fase 3)
  if (paid) await sendDigitalDownloadEmailService(paid.orderId)
  if (paid) {
    fireNotification({
      storeId,
      type: 'ORDER_PAID',
      payload: { orderId: paid.orderId, orderNumber: String(paid.saleNumber), total: paid.total },
      permission: 'can_update_orders',
    })
  }

  const expiredUnits = expiredUnitsOrder as { orderId: string; saleNumber: number; products: string } | null
  if (expiredUnits) {
    fireNotification({
      storeId,
      type: 'ORDER_EXPIRED_UNITS',
      payload: { orderId: expiredUnits.orderId, orderNumber: String(expiredUnits.saleNumber), products: expiredUnits.products },
      permission: 'can_update_orders',
    })
  }

  // A refund or chargeback of a payment of a closed shift: the adjustment was written in the
  // transaction, the owner and supervisors hear about it now (spec 4.11, 4.13)
  for (const { shiftId, orderId } of reversalAdjustments) {
    notifyCashEvent({
      kind: 'LATE_ADJUSTMENT',
      storeId,
      actorUserId: null,
      shiftId,
      adjustmentKind: 'MP_REVERSAL',
      orderId,
    })
  }

  const chargebackDetails = chargeback as OrderChargebackDetails | null
  if (chargebackDetails) {
    notifyOrderChargebackService(chargebackDetails).catch((e) =>
      console.error('[applyMpPaymentToOrderService] Chargeback notification error:', e),
    )
  }

  return outcome
}
