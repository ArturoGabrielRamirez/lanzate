import type { CreateOrderPaymentWebhookEventInput } from '@/features/sales/types/webhook.types'
import { prisma } from '@/lib/prisma'

export async function createOrderPaymentWebhookEventData(
  input: CreateOrderPaymentWebhookEventInput
): Promise<string> {
  const created = await prisma.orderPaymentWebhookEvent.create({
    data: {
      provider: 'MERCADOPAGO',
      providerEventId: input.providerEventId,
      topic: input.topic,
      type: input.type,
      payload: input.payload as never,
      payloadHash: input.payloadHash,
    },
    select: { id: true },
  })
  return created.id
}
