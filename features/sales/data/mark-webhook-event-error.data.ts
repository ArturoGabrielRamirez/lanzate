import type { PrismaTransactionClient } from '@/features/global/types'

import type { PrismaClient } from '@prisma/client'

type Tx = PrismaTransactionClient | PrismaClient

export async function markWebhookEventErrorData(
  tx: Tx,
  eventId: string,
  errorMessage: string
): Promise<void> {
  await tx.orderPaymentWebhookEvent.update({
    where: { id: eventId },
    data: { processedAt: new Date(), processingError: errorMessage },
  })
}
