import type { PrismaTransactionClient } from '@/features/global/types'

import type { Order, OrderPayment } from '@prisma/client'
import type { PrismaClient } from '@prisma/client'


type Tx = PrismaTransactionClient | PrismaClient

export async function findOrderPaymentByMpIdData(
  tx: Tx,
  mpPaymentId: string,
  externalReference?: string
): Promise<(OrderPayment & { order: Order }) | null> {
  return tx.orderPayment.findFirst({
    where: {
      OR: [
        { mpPaymentId },
        ...(externalReference ? [{ mpExternalReference: externalReference }] : []),
      ],
    },
    include: { order: true },
  })
}
