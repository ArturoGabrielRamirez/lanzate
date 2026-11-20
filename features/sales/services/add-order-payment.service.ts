'use server'

import { Prisma } from '@prisma/client'

import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data'
import { resolvePaymentCashShift } from '@/features/cash-registers/services/resolve-payment-cash-shift.service'
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available'
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import { fireLog } from '@/features/global/utils/fire-log'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { MANUAL_PAYMENT_METHOD_VALUES } from '@/features/sales/constants/payment-methods'
import { addOrderPaymentData } from '@/features/sales/data/add-order-payment.data'
import { getPosOrderContextData } from '@/features/sales/data/get-pos-order-context.data'
import { refreshOrderSurchargeData } from '@/features/sales/data/refresh-order-surcharge.data'
import { snapshotPaymentAliasData } from '@/features/sales/data/snapshot-payment-alias.data'
import { updatePaymentReferenceData } from '@/features/sales/data/update-payment-reference.data'
import { retireOrderMpPaymentLinksService } from '@/features/sales/services/retire-order-mp-payment-links.service'
import { sendDigitalDownloadEmailService } from '@/features/sales/services/send-digital-download-email.service'
import type { AddOrderPaymentInput, AddOrderPaymentResult } from '@/features/sales/types/order-creation.types'
import { checkPaymentMethodsAllowed } from '@/features/sales/utils/check-payment-methods-allowed'
import { labelCustomPayments } from '@/features/sales/utils/label-custom-payments'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { validatePosPayments } from '@/features/sales/utils/validate-pos-payments'
import { prisma } from '@/lib/prisma'

/**
 * Add Order Payment Service
 *
 * Adds one or more in-person payments to an existing OPEN/UNPAID order (a
 * "Pagar después", a seña, a storefront order paid at the counter). On payment
 * completion, deducts inventory and completes lifecycle if applicable.
 *
 * Same rules as charging at the POS (point 13):
 * - the order is looked up in the store the action already checked access to
 *   (with "can_update_orders") — not only the owner can collect;
 * - methods: in-person only (MercadoPago goes through the QR or checkout),
 *   enabled at the branch, fiado only when on, several rows only when allowed;
 * - the order row is locked, so two payments at once never see the same balance;
 * - nothing above the balance except cash, whose excess is change kept apart
 *   (validatePosPayments) — paidTotal never exceeds the total;
 * - each method adds its surcharge on what it covers, and the order's surcharge
 *   is recalculated with the methods really used (point 14).
 *
 * Cash registers (§4.9): after the order is locked, `resolvePaymentCashShift`
 * ('COUNTER') links the payments to the collector's open shift; cash without a
 * shift is rejected only in `REQUIRED` for an employee (P3 (b)), and "sin caja"
 * otherwise. Only for a store inside the release flag, and only when the caller
 * passes `cashActor`.
 *
 * Accepts an optional `reference` field (e.g. transaction ID) persisted into
 * OrderPayment.metadata for display in order detail.
 */
export async function addOrderPaymentService(
  userId: string,
  storeId: string,
  input: AddOrderPaymentInput
): Promise<AddOrderPaymentResult> {
  const { orderId, payments, reference } = input

  if (payments.length === 0) {
    throw new Error('At least one payment is required')
  }

  const order = await prisma.order.findFirst({
    where: { id: orderId, storeId },
    select: { id: true, branchId: true, storeId: true },
  })

  if (!order) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)

  const manual = payments.find((p) => !(MANUAL_PAYMENT_METHOD_VALUES as readonly string[]).includes(p.method))
  if (manual) throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_METHOD_NOT_ENABLED, { method: manual.method })

  const context = await getPosOrderContextData(storeId, order.branchId)
  const offendingMethod = checkPaymentMethodsAllowed({
    payments,
    branchMethods: context.branchMethods,
    fiadoEnabled: context.settings.fiadoEnabled,
    multiplePaymentsEnabled: context.settings.multiplePaymentsEnabled,
  })
  if (offendingMethod === 'MULTIPLE') throw new PosOrderError(ORDER_ERROR_MESSAGES.MULTIPLE_PAYMENTS_NOT_ENABLED)
  if (offendingMethod) throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_METHOD_NOT_ENABLED, { method: offendingMethod })

  let paymentStatus: string
  let recorded = 0

  await prisma.$transaction(async (tx) => {
    // The shift taken below can wait on a close in progress: bound it (cajas spec
    // §4.0), like the POS sale does
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`

    // Serializes concurrent payments on the same order: the second one waits
    // here and then sees the balance the first one left
    await tx.$executeRaw(Prisma.sql`SELECT 1 FROM orders WHERE id = ${orderId} FOR UPDATE`)

    // Balance of the sale itself, without surcharges: each payment adds its
    // method's surcharge on what it covers (point 14)
    const current = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      select: {
        total: true,
        surchargeTotal: true,
        payments: { where: { status: 'CAPTURED' }, select: { amount: true, surchargeAmount: true } },
      },
    })
    const covered = current.payments.reduce((sum, p) => sum.add(p.amount).sub(p.surchargeAmount), new Prisma.Decimal(0))
    const balance = current.total.sub(current.surchargeTotal).sub(covered).toNumber()
    if (balance <= 0) throw new PosOrderError(ORDER_ERROR_MESSAGES.ORDER_ALREADY_PAID)

    // Partial payments allowed; only cash may go above the balance (change)
    const { payments: checked } = validatePosPayments({
      checkoutMode: 'RESERVED',
      total: balance,
      payments,
      offline: false,
      surcharges: context.surcharges,
    })
    // A custom "Otro" method keeps which one it was and its name (sales-bajo-custom-method-surcharge.md)
    const validated = labelCustomPayments(checked, context.branchMethods)
    recorded = validated.length

    // The collector's shift, right after the order lock and before anything is
    // written (cajas spec §4.0: order → shift SHARE → payments)
    let cashShiftId: string | null = null
    if (input.cashActor && isCashRegistersAvailable(storeId)) {
      const cashSettings = await getStoreCashSettingsData(tx, storeId)
      const cashShift = await resolvePaymentCashShift({
        tx,
        storeId,
        actorUserId: userId,
        actor: input.cashActor,
        settings: cashSettings,
        channel: 'COUNTER',
        hasCash: validated.some((p) => p.method === 'CASH'),
      })
      cashShiftId = cashShift.shiftId
    }

    // The order's surcharge follows the methods really used (decision 3) —
    // updated before the payments so their status is computed on the new total
    await refreshOrderSurchargeData({ tx, orderId, actorUserId: userId, newPayments: validated })

    // Expired units are asked about when the goods change hands (M10): the
    // cashier charging an order not picked up yet is about to hand it over.
    // An order already picked up just takes them and notes it — they left.
    const notHandedOver = await tx.orderFulfillment.count({ where: { orderId, status: { notIn: ['COMPLETED', 'CANCELLED'] } } })

    await addOrderPaymentData({
      tx,
      orderId,
      payments: validated,
      createdByUserId: userId,
      askBeforeExpired: notHandedOver > 0,
      confirmExpiredVariantIds: input.confirmExpiredVariantIds,
      cashShiftId,
    })
    const updated = await tx.order.findUnique({
      where: { id: orderId },
      select: { paymentStatus: true },
    })
    paymentStatus = updated?.paymentStatus ?? 'UNPAID'
  }, STOCK_TRANSACTION_OPTIONS)

  // The payment that completed the order released its digital products (fase 3)
  if (paymentStatus! === 'PAID') await sendDigitalDownloadEmailService(orderId)

  if (reference?.trim() && recorded > 0) {
    await updatePaymentReferenceData(orderId, recorded, reference.trim())
  }

  // A transfer collected now keeps the alias it was paid to, like one charged
  // at the POS — before, only the sale's own payments got it (M30)
  try {
    await snapshotPaymentAliasData(orderId)
  } catch (e) {
    console.error('[addOrderPaymentService] Alias snapshot error:', e)
  }

  // Any payment here changes the balance: the Mercado Pago link for the old
  // balance must not be payable too (block 2, A5). Before, only a payment that
  // left the order paid expired it, so after a partial one the old link could
  // still be paid in full. The storefront makes a new one for the new balance.
  if (recorded > 0) await retireOrderMpPaymentLinksService(orderId)

  // Fire-and-forget activity log when order reaches fully-paid state
  if (paymentStatus! === 'PAID') {
    fireLog({
      userId,
      storeId: order.storeId,
      action: ACTIVITY_ACTIONS.ORDER_COMPLETED,
      entityType: ENTITY_TYPES.ORDER,
      entityId: orderId,
      details: 'Order marked as fully paid',
      detail: { key: 'orderMarkedPaid' },
    })
  }

  return { orderId, paymentStatus: paymentStatus! }
}
