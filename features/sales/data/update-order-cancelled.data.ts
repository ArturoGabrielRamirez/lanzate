
import type { PrismaTransactionClient } from '@/features/global/types'
import type { UpdateOrderCancelledInput } from '@/features/sales/types'

import type { Order, PrismaClient } from '@prisma/client'

type Tx = PrismaTransactionClient | PrismaClient

export async function updateOrderCancelledData(
  tx: Tx,
  input: UpdateOrderCancelledInput
): Promise<Order> {
  const { orderId, cancelledByUserId, reasonCode, reasonText, stockReturnMode } = input

  return tx.order.update({
    where: { id: orderId },
    data: {
      lifecycleStatus: 'CANCELLED',
      cancelledAt: new Date(),
      cancellation: {
        create: {
          cancelledByUserId,
          reasonCode,
          reasonText,
          stockReturnMode,
        },
      },
    },
  })
}
