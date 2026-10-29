/**
 * Verify MercadoPago Webhook Signature
 *
 * Validates the x-signature header MercadoPago sends on every webhook POST
 * (block 1, audit C2.1). The old manifest (`id:..;request-date:..;`) never
 * matched what MercadoPago signs, so with the secret set every real
 * notification was rejected.
 *
 * Algorithm (MercadoPago docs, "Webhooks → validar origen"):
 *   1. Parse ts and v1 from x-signature ("ts=<ts>,v1=<hmac>", any order)
 *   2. Manifest: "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"
 *      - data.id comes from the notification URL's `data.id` query param
 *        (the body's data.id as fallback) and is lower-cased when alphanumeric
 *   3. HMAC-SHA256(secret, manifest), compared in constant time with v1
 *
 * No timestamp window: retries can arrive hours later, and processing is
 * idempotent and always reads the payment's real state from MercadoPago,
 * so replaying a genuine notification does no harm.
 */

import { createHmac, timingSafeEqual } from 'node:crypto'

import type { VerifyMpWebhookSignatureInput } from '@/features/sales/types/webhook.types'

export function verifyMpWebhookSignature({ xSignature, xRequestId, dataId, secret }: VerifyMpWebhookSignatureInput): boolean {
  if (!secret || !xSignature || !xRequestId || !dataId) return false

  const parts = Object.fromEntries(
    xSignature.split(',').map((part) => {
      const [key, ...rest] = part.split('=')
      return [key?.trim(), rest.join('=').trim()]
    }),
  )
  const ts = parts['ts']
  const v1 = parts['v1']
  if (!ts || !v1) return false

  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId
  const manifest = `id:${id};request-id:${xRequestId};ts:${ts};`
  const expectedHex = createHmac('sha256', secret).update(manifest, 'utf8').digest('hex')

  if (!/^[0-9a-f]+$/i.test(v1)) return false
  const receivedBuf = Buffer.from(v1, 'hex')
  const expectedBuf = Buffer.from(expectedHex, 'hex')
  return receivedBuf.length === expectedBuf.length && timingSafeEqual(receivedBuf, expectedBuf)
}

/** Age of the notification per its signed ts (seconds), for logs only. Null when unparseable. */
export function getMpWebhookSignatureAgeSeconds(xSignature: string | null, now = Date.now()): number | null {
  const ts = xSignature?.match(/(?:^|,)\s*ts=(\d+)/)?.[1]
  if (!ts) return null
  // MercadoPago sends ts in milliseconds; accept seconds too
  const ms = ts.length > 11 ? Number(ts) : Number(ts) * 1000
  return Math.round((now - ms) / 1000)
}
