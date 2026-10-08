import type { PrismaTransactionClient } from '@/features/global/types'

import type { PrismaClient } from '@prisma/client'


type Tx = PrismaTransactionClient | PrismaClient

export async function cancelOrderFulfillmentsData(tx: Tx, orderId: string): Promise<void> {
  await tx.orderFulfillment.updateMany({
    where: { orderId, status: { not: 'COMPLETED' } },
    data: { status: 'CANCELLED', cancelledAt: new Date() },
  })
}
