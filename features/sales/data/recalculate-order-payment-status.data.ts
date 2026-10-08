import { Prisma } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'

import type { OrderPaymentStatus } from '@prisma/client'


const { Decimal } = Prisma

/**
 * Recalculate Order Payment Status (data-layer version, tx required)
 *
 * Sums CAPTURED payments and SUCCEEDED refunds, updates paidTotal + paymentStatus.
 * Must be called within the same transaction that mutated OrderPayment or OrderRefund
 * so the aggregation sees uncommitted writes.
 */
export async function recalculateOrderPaymentStatus(
  tx: PrismaTransactionClient,
  orderId: string
): Promise<OrderPaymentStatus> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: {
      payments: { where: { status: 'CAPTURED' } },
      refunds: { where: { status: 'SUCCEEDED' } },
    },
  })

  if (!order) throw new Error(`Order not found: ${orderId}`)

  // Free orders (total = 0) are always considered PAID — nothing to collect
  if (order.total.equals(0)) {
    await tx.order.update({ where: { id: orderId }, data: { paymentStatus: 'PAID', paidTotal: new Decimal(0) } })
    return 'PAID'
  }

  const paidTotal = order.payments.reduce(
    (sum, p) => sum.add(p.amount),
    new Decimal(0)
  )

  const refundedTotal = order.refunds.reduce(
    (sum, r) => sum.add(r.amount),
    new Decimal(0)
  )

  let paymentStatus: OrderPaymentStatus

  if (paidTotal.equals(0)) {
    paymentStatus = 'UNPAID'
  } else if (paidTotal.lessThan(order.total)) {
    paymentStatus = 'PARTIALLY_PAID'
  } else if (paidTotal.greaterThanOrEqualTo(order.total) && refundedTotal.equals(0)) {
    paymentStatus = 'PAID'
  } else if (refundedTotal.greaterThan(0) && refundedTotal.lessThan(paidTotal)) {
    paymentStatus = 'PARTIALLY_REFUNDED'
  } else {
    paymentStatus = 'REFUNDED'
  }

  await tx.order.update({
    where: { id: orderId },
    data: { paymentStatus, paidTotal },
  })

  return paymentStatus
}
