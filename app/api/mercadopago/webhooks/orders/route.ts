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

  const result = await handleMpOrderPaymentWebhookService(sha256(rawBody), payload)
  return Response.json(result)
}
