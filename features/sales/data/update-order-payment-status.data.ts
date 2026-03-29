
import type { PrismaTransactionClient } from '@/features/global/types'
import type { UpdateOrderPaymentStatusInput } from '@/features/sales/types/webhook.types'

import type { PrismaClient } from '@prisma/client'

type Tx = PrismaTransactionClient | PrismaClient

export async function updateOrderPaymentStatusData(
  tx: Tx,
  orderPaymentId: string,
  input: UpdateOrderPaymentStatusInput
): Promise<void> {
  await tx.orderPayment.update({
    where: { id: orderPaymentId },
    data: {
      ...(input.mpPaymentId !== undefined && { mpPaymentId: input.mpPaymentId }),
      mpStatus: input.mpStatus,
      mpStatusDetail: input.mpStatusDetail,
      status: input.status,
      ...(input.paidAt && { paidAt: input.paidAt }),
    },
  })
}
