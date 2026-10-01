import { sha256 } from '@/features/global/utils/hash'
import { handleMpOrderPaymentWebhookService } from '@/features/sales/services/handle-mp-order-payment-webhook.service'

export async function POST(req: Request) {
  const rawBody = await req.text()

  let payload: unknown
  try {
    payload = JSON.parse(rawBody)
  } catch {
    payload = { raw: rawBody }
  }

  // MercadoPago appends `user_id` (the collector id) to marketplace apps'
  // notification URLs — this is how we know which store's token to use to
  // fetch the payment detail (see processMpOrderPaymentWebhookService).
  const mpSellerUserId = new URL(req.url).searchParams.get('user_id') ?? undefined

  const result = await handleMpOrderPaymentWebhookService(sha256(rawBody), payload, mpSellerUserId)
  return Response.json(result)
}
