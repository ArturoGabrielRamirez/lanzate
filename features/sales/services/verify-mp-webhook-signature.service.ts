/**
 * Verify MercadoPago Webhook Signature
 *
 * Validates the x-signature header sent by MercadoPago on every webhook POST.
 *
 * Algorithm (per MP docs):
 *   1. Parse ts and v1 from x-signature header ("ts=<ts>,v1=<hmac>")
 *   2. Build manifest: "id:<dataId>;request-date:<ts>;"
 *      where dataId is the `data.id` URL query parameter from the notification URL
 *   3. Compute HMAC-SHA256(MP_ORDERS_WEBHOOK_SECRET, manifest)
 *   4. Timing-safe compare against v1
 *
 * Returns false when the secret is absent, the header is missing/malformed,
 * or the HMAC does not match.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifyMpWebhookSignature(
  xSignatureHeader: string | null,
  dataId: string | null,
): boolean {
  const secret = process.env.MP_ORDERS_WEBHOOK_SECRET;
  if (!secret) return false;

  if (!xSignatureHeader || !dataId) return false;

  // Parse "ts=<timestamp>,v1=<hmac>" — parts may appear in any order
  const parts = Object.fromEntries(
    xSignatureHeader.split(',').map((part) => part.split('=') as [string, string]),
  );
  const ts = parts['ts'];
  const v1 = parts['v1'];
  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-date:${ts};`;
  const expectedHex = createHmac('sha256', secret).update(manifest, 'utf8').digest('hex');

  try {
    const receivedBuf = Buffer.from(v1, 'hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (receivedBuf.length !== expectedBuf.length) return false;
    return timingSafeEqual(receivedBuf, expectedBuf);
  } catch {
    return false;
  }
}
