import type { PrismaTransactionClient } from '@/features/global/types'

import type { PrismaClient } from '@prisma/client'

type Tx = PrismaTransactionClient | PrismaClient

export async function getOrderForRefundData(tx: Tx, orderId: string) {
  return tx.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        include: { fulfillment: { select: { branchId: true } } },
      },
    },
  })
}
