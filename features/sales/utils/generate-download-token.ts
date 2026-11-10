import { randomBytes } from 'crypto'

/**
 * The key of a download URL (DigitalDownloadGrant.token): 32 random bytes,
 * base64url — unguessable, URL-safe, and the only thing the buyer ever gets
 * instead of the real file link (sales-digital-delivery-plan.md).
 */
export function generateDownloadToken(): string {
  return randomBytes(32).toString('base64url')
}
