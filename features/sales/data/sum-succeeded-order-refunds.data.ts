import { Prisma } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'

import type { PrismaClient } from '@prisma/client'


type Tx = PrismaTransactionClient | PrismaClient

/**
 * What's already given back of the order. With `includePending`, a
 * MercadoPago refund still on its way counts too (A1-MP): the balance checks
 * use it so a refund can't take money another one is already returning.
 */
export async function sumSucceededOrderRefundsData(
  tx: Tx,
  orderId: string,
  { includePending = false }: { includePending?: boolean } = {},
): Promise<Prisma.Decimal> {
  const agg = await tx.orderRefund.aggregate({
    where: { orderId, status: includePending ? { in: ['SUCCEEDED', 'PENDING'] } : 'SUCCEEDED' },
    _sum: { amount: true },
  })
  return agg._sum.amount ?? new Prisma.Decimal(0)
}
