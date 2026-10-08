/**
 * Verify WhatsApp Signature Service
 *
 * Validates the X-Hub-Signature-256 header sent by Meta on every webhook POST.
 * Computes HMAC-SHA256 of the raw request body using the app secret and
 * performs a timing-safe comparison to prevent timing-based attacks.
 *
 * Returns false when the signature is absent, malformed, or does not match.
 *
 * @param rawBody - The raw request body string (must NOT be parsed before this call)
 * @param signatureHeader - Value of the X-Hub-Signature-256 header, e.g. "sha256=abc..."
 * @returns true if the signature is valid, false otherwise
 */

import { createHmac, timingSafeEqual } from 'crypto';

export function verifyWhatsappSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  if (!signatureHeader) return false;

  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) return false;

  // Header format: "sha256=<hex_digest>"
  if (!signatureHeader.startsWith('sha256=')) return false;

  const receivedHex = signatureHeader.slice('sha256='.length);

  const expectedHex = createHmac('sha256', appSecret)
    .update(rawBody, 'utf8')
    .digest('hex');

  // Use timing-safe comparison to prevent timing attacks
  try {
    const receivedBuf = Buffer.from(receivedHex, 'hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');

    // Buffers must be the same length for timingSafeEqual
    if (receivedBuf.length !== expectedBuf.length) return false;

    return timingSafeEqual(receivedBuf, expectedBuf);
  } catch {
    return false;
  }
}
