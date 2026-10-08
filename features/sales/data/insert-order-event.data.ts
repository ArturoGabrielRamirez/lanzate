import type { PrismaTransactionClient } from '@/features/global/types'
import type { createOrderEventData } from '@/features/sales/utils/create-order-event-data'

import type { PrismaClient } from '@prisma/client'

type Tx = PrismaTransactionClient | PrismaClient

export async function insertOrderEventData(
  tx: Tx,
  eventData: ReturnType<typeof createOrderEventData>
): Promise<void> {
  await tx.orderEvent.create({ data: eventData })
}
