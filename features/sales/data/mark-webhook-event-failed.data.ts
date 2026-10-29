import { prisma } from '@/lib/prisma'

/**
 * Records a transient failure on a webhook event WITHOUT marking it processed,
 * so MercadoPago's retry of the same notification is processed again
 * (block 1, audit C3). Permanent outcomes use markWebhookEventErrorData.
 */
export async function markWebhookEventFailedData(eventId: string, errorMessage: string): Promise<void> {
  await prisma.orderPaymentWebhookEvent.update({
    where: { id: eventId },
    data: { processingError: errorMessage },
  })
}
