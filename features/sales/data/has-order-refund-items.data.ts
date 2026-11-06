import type { PrismaTransactionClient } from '@/features/global/types'

import type { PrismaClient } from '@prisma/client'

type Tx = PrismaTransactionClient | PrismaClient

/** Whether a refund already recorded the lines it gave back. */
export async function hasOrderRefundItemsData(tx: Tx, orderRefundId: string): Promise<boolean> {
  return (await tx.orderRefundItem.count({ where: { orderRefundId } })) > 0
}
