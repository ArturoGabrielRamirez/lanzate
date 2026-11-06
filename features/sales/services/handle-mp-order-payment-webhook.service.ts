import { Prisma } from '@prisma/client'

import { getMercadoPagoPayment } from '@/features/billing/utils/getMercadoPagoPayment'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'
import { createOrderPaymentWebhookEventData } from '@/features/sales/data/create-order-payment-webhook-event.data'
import { markWebhookEventErrorData } from '@/features/sales/data/mark-webhook-event-error.data'
import { markWebhookEventFailedData } from '@/features/sales/data/mark-webhook-event-failed.data'
import { applyMpPaymentToOrderService } from '@/features/sales/services/apply-mp-payment-to-order.service'
import { errorMessageOf, isTransientError } from '@/features/sales/utils/is-transient-error'
import { prisma } from '@/lib/prisma'

import type { StoreMercadoPagoConnection } from '@prisma/client'

/**
 * What the webhook route does with the notification afterwards:
 * - 'done': answer 200 (processed, duplicate, or permanently unusable);
 * - 'not_an_order': no order of this store matches — let the billing path try;
 * - 'retry': a transient failure — answer 5xx so MercadoPago retries.
 */
export type MpOrderWebhookResult = { status: 'done'; duplicate?: boolean } | { status: 'not_an_order' } | { status: 'retry' }

function readPayloadField(payload: unknown, key: string): string | null {
  if (!payload || typeof payload !== 'object' || !(key in payload)) return null
  const value = (payload as Record<string, unknown>)[key]
  return value == null ? null : String(value)
}

/** The event row for this delivery: a new one, or the existing one when MercadoPago resends the same body. */
async function recordEvent(payloadHash: string, payload: unknown): Promise<{ eventId: string; alreadyProcessed: boolean }> {
  try {
    const eventId = await createOrderPaymentWebhookEventData({
      providerEventId: readPayloadField(payload, 'id'),
      topic: readPayloadField(payload, 'topic'),
      type: readPayloadField(payload, 'type'),
      payload,
      payloadHash,
    })
    return { eventId, alreadyProcessed: false }
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error
    const existing = await prisma.orderPaymentWebhookEvent.findUniqueOrThrow({
      where: { payloadHash },
      select: { id: true, processedAt: true },
    })
    return { eventId: existing.id, alreadyProcessed: existing.processedAt !== null }
  }
}

/**
 * Handle a payment notification for a connected store (block 1, audit C3).
 *
 * Before, every error was swallowed and answered 200, and a resent body was
 * dropped as a duplicate even when the first attempt had failed — so a
 * payment could be charged and the order stay "unpaid" forever. Now:
 * - a body already processed is a duplicate (200);
 * - a body seen but not processed is processed again (safe: the payment is
 *   re-read from MercadoPago and applied under the order lock);
 * - a transient failure (MercadoPago or the DB down) is recorded without
 *   marking the event processed and answered 'retry', so MercadoPago resends it.
 */
export async function handleMpOrderPaymentWebhookService(
  payloadHash: string,
  payload: unknown,
  connection: Pick<StoreMercadoPagoConnection, 'storeId' | 'mpSellerUserId' | 'accessTokenEncrypted'>,
): Promise<MpOrderWebhookResult> {
  const { eventId, alreadyProcessed } = await recordEvent(payloadHash, payload)
  if (alreadyProcessed) return { status: 'done', duplicate: true }

  const data = payload && typeof payload === 'object' ? (payload as { data?: { id?: unknown } }).data : undefined
  const mpPaymentId = data?.id != null ? String(data.id) : null
  if (!mpPaymentId || !connection.accessTokenEncrypted || !connection.mpSellerUserId) {
    await markWebhookEventErrorData(prisma, eventId, mpPaymentId ? 'Store connection has no token' : 'Missing payment id')
    return { status: 'done' }
  }

  try {
    const mpPayment = await getMercadoPagoPayment(mpPaymentId, decryptToken(connection.accessTokenEncrypted))
    const outcome = await applyMpPaymentToOrderService({
      storeId: connection.storeId,
      mpSellerUserId: connection.mpSellerUserId,
      mpPayment,
      eventId,
    })
    return outcome.kind === 'not_found' ? { status: 'not_an_order' } : { status: 'done' }
  } catch (error) {
    const message = errorMessageOf(error)
    if (isTransientError(error)) {
      await markWebhookEventFailedData(eventId, message).catch(() => {})
      console.error(`[mp-webhook] order payment ${mpPaymentId}: transient failure, asking MercadoPago to retry —`, message)
      return { status: 'retry' }
    }
    await markWebhookEventErrorData(prisma, eventId, message)
    console.error(`[mp-webhook] order payment ${mpPaymentId}: permanent failure —`, message)
    return { status: 'done' }
  }
}
