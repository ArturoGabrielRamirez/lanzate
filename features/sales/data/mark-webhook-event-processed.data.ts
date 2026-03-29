import type { PrismaTransactionClient } from '@/features/global/types'

import type { PrismaClient } from '@prisma/client'


type Tx = PrismaTransactionClient | PrismaClient

export async function markWebhookEventProcessedData(
  tx: Tx,
  eventId: string,
  orderPaymentId: string
): Promise<void> {
  await tx.orderPaymentWebhookEvent.update({
    where: { id: eventId },
    data: { processedAt: new Date(), orderPaymentId },
  })
}
