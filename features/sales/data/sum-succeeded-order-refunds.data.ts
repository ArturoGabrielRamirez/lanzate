import { Prisma } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'

import type { PrismaClient } from '@prisma/client'


type Tx = PrismaTransactionClient | PrismaClient

export async function sumSucceededOrderRefundsData(tx: Tx, orderId: string): Promise<Prisma.Decimal> {
  const agg = await tx.orderRefund.aggregate({
    where: { orderId, status: 'SUCCEEDED' },
    _sum: { amount: true },
  })
  return agg._sum.amount ?? new Prisma.Decimal(0)
}
