import { Prisma } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'

/**
 * What's already given back of one payment, or on its way (A1-MP): SUCCEEDED
 * refunds plus a MercadoPago refund still PENDING, so two refunds of the same
 * payment can't both fit in what's left.
 */
export async function sumOrderPaymentRefundsData(tx: PrismaTransactionClient, orderPaymentId: string): Promise<Prisma.Decimal> {
  const agg = await tx.orderRefund.aggregate({
    where: { orderPaymentId, status: { in: ['SUCCEEDED', 'PENDING'] } },
    _sum: { amount: true },
  })
  return agg._sum.amount ?? new Prisma.Decimal(0)
}
