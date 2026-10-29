import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import type { ResolvedRefundItem } from '@/features/sales/types'

type Tx = PrismaTransactionClient | PrismaClient

/** Records which lines and units a refund gave back (audit A1). */
export async function createOrderRefundItemsData(
  tx: Tx,
  orderRefundId: string,
  items: ResolvedRefundItem[],
  returnToStock: boolean,
): Promise<void> {
  if (items.length === 0) return
  await tx.orderRefundItem.createMany({
    data: items.map((item) => ({
      orderRefundId,
      orderItemId: item.orderItemId,
      quantity: item.quantity,
      amount: new Prisma.Decimal(item.amount),
      returnToStock,
    })),
  })
}
