import { PaymentRefund } from 'mercadopago'

import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import { createMpApiRefundData } from '@/features/marketplace/data/create-mp-api-refund.data'
import { findCapturedMpOrderPaymentData } from '@/features/marketplace/data/find-captured-mp-order-payment.data'
import { findMpApiRefundData } from '@/features/marketplace/data/find-mp-api-refund.data'
import { findRecordedMpRefundData } from '@/features/marketplace/data/find-recorded-mp-refund.data'
import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data'
import type { ProcessMpRefundOptions } from '@/features/marketplace/types/marketplace.types'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'
import { createOrderRefundItemsData } from '@/features/sales/data/create-order-refund-items.data'
import { getOrderForRefundData } from '@/features/sales/data/get-order-for-refund.data'
import { getOrderItemsReturnedQuantitiesData } from '@/features/sales/data/get-order-items-returned-quantities.data'
import { hasOrderRefundItemsData } from '@/features/sales/data/has-order-refund-items.data'
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data'
import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import { assertRefundReturnBranchData } from '@/features/sales/data/refund-return-branch.data';
import { restockOrderInventoryData } from '@/features/sales/data/restock-order-inventory.data'
import { resolveRefundItems } from '@/features/sales/utils/resolve-refund-items'
import { toRefundableOrderLines } from '@/features/sales/utils/to-refundable-order-lines'
import { prisma } from '@/lib/prisma'

function isMpAlreadyRefundedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  // MP SDK wraps API errors: { status: 400, cause: [{ code: "4037", ... }] }
  const cause = (err as Record<string, unknown>).cause
  if (Array.isArray(cause)) {
    return cause.some(
      (c) =>
        typeof c === 'object' &&
        c !== null &&
        (String((c as Record<string, unknown>).code) === '4037' ||
          String((c as Record<string, unknown>).description)
            .toLowerCase()
            .includes('already')),
    )
  }
  const msg = String((err as Record<string, unknown>).message ?? '')
  return msg.toLowerCase().includes('already')
}

export async function processMpRefundService(
  orderId: string,
  storeId: string,
  options: ProcessMpRefundOptions = {},
): Promise<{ mpRefundId: string }> {
  const payment = await findCapturedMpOrderPaymentData(orderId)
  if (!payment?.mpPaymentId) throw new Error('NO_MP_PAYMENT')

  const existingRefund = await findMpApiRefundData(orderId)
  if (existingRefund?.status === 'SUCCEEDED') throw new Error('ALREADY_REFUNDED')

  const connection = await getStoreMpConnectionData(storeId)
  if (!connection || connection.status !== 'CONNECTED' || !connection.accessTokenEncrypted) {
    throw new Error('NO_CONNECTION')
  }
  const accessToken = decryptToken(connection.accessTokenEncrypted)
  const config = getMercadoPagoConfigForToken(accessToken)

  const selections = options.items ?? []
  const returnToStock = options.returnToStock ?? false

  // Before Mercado Pago moves the money: a sale of an archived branch needs
  // the branch its units go back to (M12), or the refund would be half done
  await assertRefundReturnBranchData(prisma, { orderId, storeId, returnBranchId: options.returnBranchId, returnToStock: returnToStock && selections.length > 0 })

  // Check the picked lines BEFORE asking MP for the money: once MP refunds,
  // there's no undoing it, so a bad selection must fail here (audit A1).
  if (selections.length > 0) {
    const order = await getOrderForRefundData(prisma, orderId)
    if (!order) throw new Error('Order not found')
    const returned = await getOrderItemsReturnedQuantitiesData(prisma, orderId)
    resolveRefundItems(toRefundableOrderLines(order.items), returned, selections)
  }

  const refundInput = {
    orderId,
    orderPaymentId: payment.id,
    amount: payment.amount,
    currency: payment.currency,
    reason: options.reason,
    mpRefundId: '',
  }

  try {
    const refundResult = await new PaymentRefund(config).create({
      payment_id: Number(payment.mpPaymentId),
      body: {},
    })

    const mpRefundId = String((refundResult as { id?: number }).id ?? '')
    refundInput.mpRefundId = mpRefundId

    await prisma.$transaction(async (tx) => {
      // A double click sends two refunds to MP: one succeeds, the other gets
      // "already refunded" and records it below — and the payment webhook may
      // record the same refund too. Under the order lock, reuse whichever was
      // recorded first instead of counting the money twice (audit A2).
      await lockOrderForUpdateData(tx, orderId)
      const refund =
        (await findRecordedMpRefundData(tx, payment.id)) ??
        (await createMpApiRefundData(refundInput, 'SUCCEEDED', tx))

      // The lines given back (audit A1). The money is already back at this
      // point, so a line returned by someone else in the meantime is trimmed
      // (clamp) instead of failing; and if the webhook recorded this refund
      // first, its items are added here only once.
      const order = selections.length > 0 ? await getOrderForRefundData(tx, orderId) : null
      const alreadyHasItems = await hasOrderRefundItemsData(tx, refund.id)
      if (order && !alreadyHasItems) {
        const returned = await getOrderItemsReturnedQuantitiesData(tx, orderId)
        const refundItems = resolveRefundItems(toRefundableOrderLines(order.items), returned, selections, { clamp: true })
        await createOrderRefundItemsData(tx, refund.id, refundItems, returnToStock)

        if (returnToStock && refundItems.length > 0) {
          await restockOrderInventoryData({
            tx,
            orderId,
            orderRefundId: refund.id,
            items: refundItems,
            createdByUserId: options.actorUserId ?? null,
            returnBranchId: options.returnBranchId ?? null,
          })
        }
      }

      await recalculateOrderPaymentStatus(tx, orderId)
    }, STOCK_TRANSACTION_OPTIONS)

    return { mpRefundId }
  } catch (err) {
    if (isMpAlreadyRefundedError(err)) {
      // Refund was done outside Lanzate — record as SUCCEEDED so UI reflects reality
      // Only when nobody recorded it yet: the other click of a double click or
      // the webhook may already have (audit A2)
      await prisma.$transaction(async (tx) => {
        await lockOrderForUpdateData(tx, orderId)
        if (!(await findRecordedMpRefundData(tx, payment.id))) {
          await createMpApiRefundData(refundInput, 'SUCCEEDED', tx)
        }
        await recalculateOrderPaymentStatus(tx, orderId)
      }, STOCK_TRANSACTION_OPTIONS)
      throw new Error('ALREADY_REFUNDED')
    }

    // Persist failure so the UI can display the error state and retry info
    await createMpApiRefundData(refundInput, 'FAILED').catch(() => {
      // best-effort — don't mask the original error if this write also fails
    })

    throw err
  }
}
