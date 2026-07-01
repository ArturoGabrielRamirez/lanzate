import crypto from 'crypto';

/**
 * Parses and verifies a Facebook signed_request.
 *
 * Facebook encodes the value as "<base64url_sig>.<base64url_payload>".
 * We re-compute the HMAC-SHA256 of the raw payload string (before base64
 * decoding) and compare it byte-for-byte against the provided signature.
 *
 * @returns The decoded JSON payload on success, or null for any invalid input.
 */
export function verifyAndDecodeSignedRequest(
  signedRequest: string,
  appSecret: string,
): Record<string, unknown> | null {
  const dotIndex = signedRequest.indexOf('.');
  if (dotIndex === -1) return null;

  const encodedSig = signedRequest.slice(0, dotIndex);
  const encodedPayload = signedRequest.slice(dotIndex + 1);

  const sig = Buffer.from(encodedSig.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

  const expectedSig = crypto
    .createHmac('sha256', appSecret)
    .update(encodedPayload)
    .digest();

  if (sig.length !== expectedSig.length) return null;

  if (!crypto.timingSafeEqual(sig, expectedSig)) return null;

  try {
    const json = Buffer.from(
      encodedPayload.replace(/-/g, '+').replace(/_/g, '/'),
      'base64',
    ).toString('utf8');
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}
