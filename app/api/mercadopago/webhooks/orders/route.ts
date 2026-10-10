import { sha256 } from '@/features/global/utils/hash'
import { handleMpOrderPaymentWebhookService } from '@/features/sales/services/handle-mp-order-payment-webhook.service'
import { verifyMpWebhookSignature } from '@/features/sales/services/verify-mp-webhook-signature.service'

export async function POST(req: Request) {
  const rawBody = await req.text()

  const url = new URL(req.url)

  // Verify MercadoPago signature before processing.
  // MP sends x-signature ("ts=<ts>,v1=<hmac>") and the payment id as the
  // `data.id` URL query param. The secret is MP_ORDERS_WEBHOOK_SECRET, set
  // in the MP developer portal when configuring the webhook URL.
  // If the env var is absent (local dev without MP configured), we skip
  // verification and log a warning. In production the var must always be set.
  if (process.env.MP_ORDERS_WEBHOOK_SECRET) {
    const valid = verifyMpWebhookSignature(
      req.headers.get('x-signature'),
      url.searchParams.get('data.id'),
    )
    if (!valid) {
      console.warn('[mp-orders-webhook] Invalid signature — request rejected')
      return new Response(null, { status: 400 })
    }
  } else {
    console.warn('[mp-orders-webhook] MP_ORDERS_WEBHOOK_SECRET not set — skipping signature verification')
  }

  let payload: unknown
  try {
    payload = JSON.parse(rawBody)
  } catch {
    payload = { raw: rawBody }
  }

  // MercadoPago appends `user_id` (the collector id) to marketplace apps'
  // notification URLs — this is how we know which store's token to use to
  // fetch the payment detail (see processMpOrderPaymentWebhookService).
  const mpSellerUserId = url.searchParams.get('user_id') ?? undefined

  const result = await handleMpOrderPaymentWebhookService(sha256(rawBody), payload, mpSellerUserId)
  return Response.json(result)
}
