import { Prisma } from '@prisma/client'

import { createOrderPaymentWebhookEventData } from '@/features/sales/data/create-order-payment-webhook-event.data'
import { markWebhookEventErrorData } from '@/features/sales/data/mark-webhook-event-error.data'
import { processMpOrderPaymentWebhookService } from '@/features/sales/services/process-mp-order-payment-webhook.service'
import type { WebhookResponse } from '@/features/sales/types/webhook.types'
import { prisma } from '@/lib/prisma'

export async function handleMpOrderPaymentWebhookService(
  payloadHash: string,
  payload: unknown,
  mpSellerUserId?: string
): Promise<WebhookResponse> {
  let eventId: string

  try {
    eventId = await createOrderPaymentWebhookEventData({
      providerEventId:
        typeof payload === 'object' && payload && 'id' in payload
          ? String((payload as { id?: unknown }).id ?? '')
          : null,
      topic:
        typeof payload === 'object' && payload && 'topic' in payload
          ? String((payload as { topic?: unknown }).topic ?? '')
          : null,
      type:
        typeof payload === 'object' && payload && 'type' in payload
          ? String((payload as { type?: unknown }).type ?? '')
          : null,
      payload,
      payloadHash,
    })
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return { ok: true, duplicate: true }
    }
    throw error
  }

  try {
    const mpPaymentId =
      typeof payload === 'object' && payload && 'data' in payload
        ? (payload as { data?: { id?: string | number } }).data?.id
        : undefined

    if (!mpPaymentId) {
      await markWebhookEventErrorData(prisma, eventId, 'Missing payment id')
      return { ok: true }
    }

    await processMpOrderPaymentWebhookService(eventId, mpPaymentId, mpSellerUserId)
  } catch (error) {
    await markWebhookEventErrorData(
      prisma,
      eventId,
      error instanceof Error ? error.message : 'Unknown error'
    )
  }

  return { ok: true }
}
