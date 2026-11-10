import { Prisma } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order'
import type { RefreshOrderSurchargeInput, SelectedPaymentMethodSnapshot } from '@/features/sales/types/order-creation.types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { surchargeCents } from '@/features/sales/utils/payment-surcharge'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'

const toCents = (value: Prisma.Decimal | number) => Math.round(Number(value) * 100)

/**
 * Refresh Order Surcharge (data layer)
 *
 * Keeps Order.surchargeTotal / total in step with the payments that stand
 * (point 14), so the surcharge is always the one of how the order was really
 * paid (decision 3):
 * - base = total − surchargeTotal (what the sale costs, never changes here);
 * - surcharge = Σ surchargeAmount of the CAPTURED payments (+ `newPayments`,
 *   about to be created), plus — for a storefront order with a chosen method —
 *   that method's surcharge on the base nobody covered yet.
 *
 * Called when a later payment is registered (before it is created, so the
 * payment status is computed against the new total) and after a payment is
 * voided. When the total changes on an order with a chosen method, a note goes
 * to the timeline. Must run inside the transaction that changes the payments.
 */
export async function refreshOrderSurchargeData({ tx, orderId, actorUserId, newPayments = [] }: RefreshOrderSurchargeInput & { tx: PrismaTransactionClient }): Promise<void> {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    select: {
      total: true,
      surchargeTotal: true,
      selectedPaymentMethod: true,
      payments: { where: { status: 'CAPTURED' }, select: { amount: true, surchargeAmount: true } },
    },
  })

  const base = toCents(order.total) - toCents(order.surchargeTotal)
  const payments = [
    ...order.payments.map((p) => ({ amount: toCents(p.amount), surcharge: toCents(p.surchargeAmount) })),
    ...newPayments.map((p) => ({ amount: toCents(p.amount), surcharge: toCents(p.surchargeAmount ?? 0) })),
  ]
  const paidSurcharge = payments.reduce((sum, p) => sum + p.surcharge, 0)
  const covered = payments.reduce((sum, p) => sum + p.amount - p.surcharge, 0)

  const selected = order.selectedPaymentMethod as SelectedPaymentMethodSnapshot | null
  const pending = selected
    ? surchargeCents(Math.max(0, base - covered), { type: selected.surchargeType, value: selected.surchargeValue })
    : 0

  const surcharge = paidSurcharge + pending
  const previous = toCents(order.surchargeTotal)
  if (surcharge === previous) return
  // A surcharge can't push the total past what the column holds (sales-bajo-order-limits.md)
  if ((base + surcharge) / 100 > ORDER_MAX_TOTAL) throw new PosOrderError(ORDER_ERROR_MESSAGES.TOTAL_TOO_LARGE)

  await tx.order.update({
    where: { id: orderId },
    data: { surchargeTotal: new Prisma.Decimal(surcharge / 100), total: new Prisma.Decimal((base + surcharge) / 100) },
  })

  if (selected) {
    await tx.orderEvent.create({
      data: createOrderEventData(orderId, actorUserId, {
        eventType: 'NOTE_ADDED',
        message: 'Payment-method surcharge recalculated with the method actually used.',
        metadata: { surchargeChange: { from: previous / 100, to: surcharge / 100 } },
      }),
    })
  }
}
