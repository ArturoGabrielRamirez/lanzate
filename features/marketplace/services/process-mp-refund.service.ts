import { Prisma } from '@prisma/client'
import { PaymentRefund } from 'mercadopago'

import { recordMpReversalAdjustmentData } from '@/features/cash-registers/data/record-mp-reversal-adjustment.data'
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service'
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import type { PrismaTransactionClient } from '@/features/global/types'
import { createPendingMpApiRefundData } from '@/features/marketplace/data/create-pending-mp-api-refund.data'
import { findCapturedMpOrderPaymentData } from '@/features/marketplace/data/find-captured-mp-order-payment.data'
import { findPendingMpApiRefundData } from '@/features/marketplace/data/find-pending-mp-api-refund.data'
import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data'
import type {
  PendingMpRefundMetadata,
  ProcessMpRefundOptions,
  ProcessMpRefundResult,
} from '@/features/marketplace/types/marketplace.types'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { createOrderRefundItemsData } from '@/features/sales/data/create-order-refund-items.data'
import { findOrderRefundByMpRefundIdData } from '@/features/sales/data/find-order-refund-by-mp-refund-id.data'
import { getOrderForRefundData } from '@/features/sales/data/get-order-for-refund.data'
import { getOrderItemsReturnedQuantitiesData } from '@/features/sales/data/get-order-items-returned-quantities.data'
import { hasOrderRefundItemsData } from '@/features/sales/data/has-order-refund-items.data'
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data'
import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import { assertRefundReturnBranchData } from '@/features/sales/data/refund-return-branch.data';
import { restockOrderInventoryData } from '@/features/sales/data/restock-order-inventory.data'
import { sumOrderPaymentRefundsData } from '@/features/sales/data/sum-order-payment-refunds.data'
import { sumSucceededOrderRefundsData } from '@/features/sales/data/sum-succeeded-order-refunds.data'
import { resolveRefundItems } from '@/features/sales/utils/resolve-refund-items'
import { toRefundableOrderLines } from '@/features/sales/utils/to-refundable-order-lines'
import { prisma } from '@/lib/prisma'

import type { OrderRefund } from '@prisma/client'

/**
 * A refund still PENDING this recently is another click's request in flight;
 * an older one was left unconfirmed (timeout, crash) and the next attempt
 * finishes it with the same idempotency key.
 */
const PENDING_IN_FLIGHT_MS = 2 * 60 * 1000

/** MP's error codes in the body the SDK throws: `{ status, cause: [{ code, description }] }`. */
function mpErrorCodes(err: unknown): string[] {
  if (!err || typeof err !== 'object') return []
  const cause = (err as Record<string, unknown>).cause
  if (!Array.isArray(cause)) return []
  return cause
    .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
    .map((c) => String(c.code))
}

function isMpAlreadyRefundedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  // 4296 is the documented "already refunded"; 4037 was seen before
  if (mpErrorCodes(err).some((code) => code === '4296' || code === '4037')) return true
  const cause = (err as Record<string, unknown>).cause
  if (Array.isArray(cause) && cause.some((c) => String((c as Record<string, unknown> | null)?.description ?? '').toLowerCase().includes('already'))) {
    return true
  }
  const msg = String((err as Record<string, unknown>).message ?? '')
  return msg.toLowerCase().includes('already')
}

/** The payment's method doesn't take an amount (3024, 4295): only the whole payment, or the MP panel. */
function isPartialRefundNotSupportedError(err: unknown): boolean {
  return mpErrorCodes(err).some((code) => code === '3024' || code === '4295')
}

/**
 * MP answered and said no (a 4xx): the refund wasn't made. Anything else — a
 * timeout, a network error, a 5xx after the SDK's retries — leaves it unknown.
 */
function isDefinitiveMpRejection(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const status = Number((err as Record<string, unknown>).status)
  return Number.isFinite(status) && status >= 400 && status < 500
}

/** After the commit: the owner and supervisors hear about an MP_REVERSAL adjustment of a closed shift (spec 4.11, 4.13). */
function notifyReversalAdjustment(storeId: string, orderId: string, shiftId: string) {
  notifyCashEvent({ kind: 'LATE_ADJUSTMENT', storeId, actorUserId: null, shiftId, adjustmentKind: 'MP_REVERSAL', orderId })
}

async function markRefundFailedData(tx: PrismaTransactionClient, refund: OrderRefund) {
  await tx.orderRefund.updateMany({ where: { id: refund.id, status: 'PENDING' }, data: { status: 'FAILED' } })
}

/**
 * Process MP Refund Service (A1-MP)
 *
 * Gives back all or part of a MercadoPago payment through MP's API. One
 * OrderRefund row per refund at MP:
 *
 * 1. Under the order lock, the amount is checked against what's left of the
 *    payment and of the order, the lines against what's still unreturned, and
 *    the refund is recorded PENDING with the X-Idempotency-Key it will send.
 *    A second click finds it and gets REFUND_IN_PROGRESS.
 * 2. MP is asked for it: an empty body for the whole payment, `{ amount }`
 *    otherwise.
 * 3. Under the lock again, the row becomes SUCCEEDED with MP's refund id and
 *    the amount MP gave back, and the picked lines go back to stock. If the
 *    webhook recorded the same MP refund first, that row is used instead.
 *
 * Without an answer from MP (timeout), the row stays PENDING: the webhook
 * closes it when MP reports the refund, or the next attempt (after
 * PENDING_IN_FLIGHT_MS) retries it with the same key, which MP doesn't repeat.
 */
export async function processMpRefundService(
  orderId: string,
  storeId: string,
  options: ProcessMpRefundOptions = {},
): Promise<ProcessMpRefundResult> {
  const connection = await getStoreMpConnectionData(storeId)
  if (!connection || connection.status !== 'CONNECTED' || !connection.accessTokenEncrypted) {
    throw new Error('NO_CONNECTION')
  }
  const accessToken = decryptToken(connection.accessTokenEncrypted)

  const selections = options.items ?? []
  const returnToStock = options.returnToStock ?? false

  // Before Mercado Pago moves the money: a sale of an archived branch needs
  // the branch its units go back to (M12), or the refund would be half done
  await assertRefundReturnBranchData(prisma, { orderId, storeId, returnBranchId: options.returnBranchId, returnToStock: returnToStock && selections.length > 0 })

  // ── 1. Reserve ─────────────────────────────────────────────────────────────
  const { refund, mpPaymentId, resumed } = await prisma.$transaction(async (tx) => {
    await lockOrderForUpdateData(tx, orderId)
    const payment = await findCapturedMpOrderPaymentData(tx, orderId, options.orderPaymentId)
    if (!payment?.mpPaymentId) throw new Error('NO_MP_PAYMENT')

    const pending = await findPendingMpApiRefundData(tx, payment.id)
    if (pending) {
      if (Date.now() - pending.createdAt.getTime() < PENDING_IN_FLIGHT_MS) throw new Error(ORDER_ERROR_MESSAGES.MP_REFUND_IN_PROGRESS)
      return { refund: pending, mpPaymentId: payment.mpPaymentId, resumed: true }
    }

    const order = await getOrderForRefundData(tx, orderId)
    if (!order) throw new Error('Order not found')

    const takenFromPayment = await sumOrderPaymentRefundsData(tx, payment.id)
    const paymentLeft = payment.amount.sub(takenFromPayment)
    // A cash refund recorded by hand isn't tied to a payment, but it still
    // comes out of what the customer paid
    const orderLeft = order.paidTotal.sub(await sumSucceededOrderRefundsData(tx, orderId, { includePending: true }))
    const left = Prisma.Decimal.min(paymentLeft, orderLeft)
    if (left.lessThanOrEqualTo(0)) throw new Error(ORDER_ERROR_MESSAGES.MP_REFUND_ALREADY_REFUNDED)

    const amount = (options.amount ?? left).toDecimalPlaces(2)
    if (amount.lessThanOrEqualTo(0)) throw new Error(ORDER_ERROR_MESSAGES.MP_REFUND_AMOUNT_MUST_BE_POSITIVE)
    if (amount.greaterThan(left)) throw new Error(ORDER_ERROR_MESSAGES.MP_REFUND_EXCEEDS_BALANCE)

    // Check the picked lines BEFORE asking MP for the money: once MP refunds,
    // there's no undoing it, so a bad selection must fail here (audit A1).
    if (selections.length > 0) {
      const returned = await getOrderItemsReturnedQuantitiesData(tx, orderId)
      resolveRefundItems(toRefundableOrderLines(order.items), returned, selections)
    }

    const metadata: PendingMpRefundMetadata = {
      total: takenFromPayment.isZero() && amount.equals(payment.amount),
      items: selections,
      returnToStock,
      returnBranchId: options.returnBranchId ?? null,
      actorUserId: options.actorUserId ?? null,
    }
    const created = await createPendingMpApiRefundData(tx, {
      orderId,
      orderPaymentId: payment.id,
      amount,
      currency: payment.currency,
      reason: options.reason,
      metadata,
    })
    return { refund: created, mpPaymentId: payment.mpPaymentId, resumed: false }
  }, STOCK_TRANSACTION_OPTIONS)

  const request = refund.metadata as unknown as PendingMpRefundMetadata

  // ── 2. Ask MercadoPago ─────────────────────────────────────────────────────
  let mpRefund: { id?: number; amount?: number }
  try {
    // A config of its own: the SDK keeps request options (the key) on it
    mpRefund = await new PaymentRefund(getMercadoPagoConfigForToken(accessToken)).create({
      payment_id: Number(mpPaymentId),
      body: request.total ? {} : { amount: refund.amount.toNumber() },
      requestOptions: { idempotencyKey: refund.idempotencyKey ?? undefined },
    })
  } catch (err) {
    if (isMpAlreadyRefundedError(err)) {
      // Refunded in full outside Lanzate (the MP panel). When the whole payment
      // was asked for, that's exactly this refund: record it so the order
      // reflects reality. A partial one wasn't made; the webhook records what
      // MP actually gave back.
      const reversalShiftId = await prisma.$transaction(async (tx) => {
        await lockOrderForUpdateData(tx, orderId)
        let shiftId: string | null = null
        if (request.total) {
          const { count } = await tx.orderRefund.updateMany({
            where: { id: refund.id, status: 'PENDING' },
            data: { status: 'SUCCEEDED', processedAt: new Date() },
          })
          // The row only became SUCCEEDED here if updateMany changed it (the webhook may have closed it first)
          if (count > 0) shiftId = (await recordMpReversalAdjustmentData(tx, refund.id)).shiftId
        } else {
          await markRefundFailedData(tx, refund)
        }
        await recalculateOrderPaymentStatus(tx, orderId)
        return shiftId
      }, STOCK_TRANSACTION_OPTIONS)
      if (reversalShiftId) notifyReversalAdjustment(storeId, orderId, reversalShiftId)
      throw new Error(ORDER_ERROR_MESSAGES.MP_REFUND_ALREADY_REFUNDED)
    }

    if (isPartialRefundNotSupportedError(err) || isDefinitiveMpRejection(err)) {
      await prisma.$transaction(async (tx) => markRefundFailedData(tx, refund))
      if (isPartialRefundNotSupportedError(err)) throw new Error(ORDER_ERROR_MESSAGES.MP_REFUND_PARTIAL_NOT_SUPPORTED)
      throw err
    }

    // No answer: MP may or may not have made it. The row stays PENDING.
    console.error('[processMpRefundService] MercadoPago did not confirm refund', refund.id, err)
    throw new Error(ORDER_ERROR_MESSAGES.MP_REFUND_UNCONFIRMED)
  }

  // ── 3. Record it ───────────────────────────────────────────────────────────
  const mpRefundId = mpRefund.id != null ? String(mpRefund.id) : ''
  const mpAmount = mpRefund.amount != null ? new Prisma.Decimal(mpRefund.amount) : refund.amount

  const { target: recorded, reversalShiftId } = await prisma.$transaction(async (tx) => {
    // A double click, a retry or the webhook may be recording the same refund:
    // under the order lock, whoever comes second sees the first (audit A2)
    await lockOrderForUpdateData(tx, orderId)
    const current = await tx.orderRefund.findUniqueOrThrow({ where: { id: refund.id } })

    let target = current
    const byMpId = mpRefundId ? await findOrderRefundByMpRefundIdData(tx, mpRefundId) : null
    // MP refund ids are global: one on another payment is bad data, never reuse it
    const idTakenElsewhere = !!byMpId && byMpId.orderPaymentId !== current.orderPaymentId
    if (idTakenElsewhere) console.error('[processMpRefundService] MP refund', mpRefundId, 'already recorded on another payment')

    if (byMpId && !idTakenElsewhere && byMpId.id !== current.id) {
      // The webhook recorded this MP refund on a row of its own first: keep
      // that one, drop the reservation (it has no lines or movements yet)
      await tx.orderRefund.delete({ where: { id: current.id } })
      target = byMpId
    } else if (current.status !== 'SUCCEEDED') {
      // Still PENDING (the webhook didn't close it first): MP says it's done
      target = await tx.orderRefund.update({
        where: { id: current.id },
        data: {
          status: 'SUCCEEDED',
          processedAt: new Date(),
          amount: mpAmount,
          mpRefundId: mpRefundId && !idTakenElsewhere ? mpRefundId : null,
          metadata: { ...(current.metadata as Prisma.JsonObject), mpRefundId },
        },
      })
    }

    // A refund of a payment of a closed shift needs its MP_REVERSAL adjustment (cash registers,
    // spec 4.11). Whichever row this ended up on — the reservation just closed, the webhook's row
    // it adopted, or a reservation the webhook had already closed — the helper is idempotent: the
    // ones that already have their adjustment write nothing.
    const { shiftId: reversalShiftId } = await recordMpReversalAdjustmentData(tx, target.id)

    // The lines given back (audit A1). The money is already back at this
    // point, so a line returned by someone else in the meantime is trimmed
    // (clamp) instead of failing; added once even if this runs twice.
    if (request.items.length > 0 && !(await hasOrderRefundItemsData(tx, target.id))) {
      const order = await getOrderForRefundData(tx, orderId)
      if (order) {
        const returned = await getOrderItemsReturnedQuantitiesData(tx, orderId)
        const refundItems = resolveRefundItems(toRefundableOrderLines(order.items), returned, request.items, { clamp: true })
        await createOrderRefundItemsData(tx, target.id, refundItems, request.returnToStock)

        if (request.returnToStock && refundItems.length > 0) {
          await restockOrderInventoryData({
            tx,
            orderId,
            orderRefundId: target.id,
            items: refundItems,
            createdByUserId: request.actorUserId,
            returnBranchId: request.returnBranchId,
          })
        }
      }
    }

    await recalculateOrderPaymentStatus(tx, orderId)
    return { target, reversalShiftId }
  }, STOCK_TRANSACTION_OPTIONS)

  if (reversalShiftId) notifyReversalAdjustment(storeId, orderId, reversalShiftId)

  return { mpRefundId, amount: recorded.amount.toNumber(), resumed }
}
