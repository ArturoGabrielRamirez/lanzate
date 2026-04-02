import type { PrismaTransactionClient } from '@/features/global/types'
import type { CreateOrderRefundDataInput } from '@/features/sales/types'

import type { PrismaClient } from '@prisma/client'

type Tx = PrismaTransactionClient | PrismaClient

export async function createOrderRefundData(tx: Tx, input: CreateOrderRefundDataInput) {
  return tx.orderRefund.create({
    data: {
      ...input,
      status: 'SUCCEEDED',
      processedAt: new Date(),
    },
  })
}
