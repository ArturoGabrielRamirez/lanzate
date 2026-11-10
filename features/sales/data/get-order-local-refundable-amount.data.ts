import { Prisma } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import { sumSucceededOrderRefundsData } from '@/features/sales/data/sum-succeeded-order-refunds.data'

import type { PrismaClient } from '@prisma/client'

type Tx = PrismaTransactionClient | PrismaClient

/**
 * How much of what's captured locally (anything but a Mercado Pago payment with
 * a payment number — a hand-typed one is given back by hand too, same rule as
 * isMpApiRefundablePayment) is still owed back
 * on cancelling (the "seña al cancelar" bajo) — capped by what the order
 * still owes overall, since a manual refund is never tied to where the money
 * came from (M20): it can't promise back more local money than is left.
 */
export async function getOrderLocalRefundableAmountData(tx: Tx, orderId: string): Promise<Prisma.Decimal> {
  const [order, localCaptured, refunded] = await Promise.all([
    tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { paidTotal: true } }),
    tx.orderPayment.aggregate({
      where: { orderId, status: 'CAPTURED', NOT: { method: 'MERCADOPAGO', mpPaymentId: { not: null } } },
      _sum: { amount: true },
    }),
    sumSucceededOrderRefundsData(tx, orderId, { includePending: true }),
  ])
  const overallRemaining = Prisma.Decimal.max(0, order.paidTotal.sub(refunded))
  const local = localCaptured._sum.amount ?? new Prisma.Decimal(0)
  return Prisma.Decimal.min(local, overallRemaining)
}
