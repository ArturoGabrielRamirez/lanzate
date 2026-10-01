/**
 * OAuth `state` signing for the MercadoPago Connect flow.
 *
 * The callback (`app/api/marketplace/mercadopago/callback/route.ts`) has no
 * server-side record of which store initiated the OAuth redirect — MP just
 * echoes back whatever `state` we sent. Signing it (storeId + short expiry +
 * HMAC) stops a crafted callback request from completing a connection for a
 * store the caller doesn't own; the callback still re-checks ownership
 * against the signed-in session on top of this.
 */

import { createHmac, timingSafeEqual } from 'crypto'

const STATE_TTL_MS = 10 * 60 * 1000 // 10 minutes — long enough to complete the MP authorization screen

function getStateSigningKey(): string {
  const key = process.env.MP_TOKEN_ENCRYPTION_KEY
  if (!key) {
    throw new Error('MP_TOKEN_ENCRYPTION_KEY environment variable is required')
  }
  return key
}

function sign(payload: string): string {
  return createHmac('sha256', getStateSigningKey()).update(payload).digest('base64url')
}

export function signConnectState(storeId: string): string {
  const expiresAt = Date.now() + STATE_TTL_MS
  const payload = `${storeId}.${expiresAt}`
  return `${payload}.${sign(payload)}`
}

/** Returns the storeId if `state` is well-formed, unexpired, and correctly signed — null otherwise. */
export function verifyConnectState(state: string): string | null {
  const parts = state.split('.')
  if (parts.length !== 3) return null

  const [storeId, expiresAtRaw, signature] = parts
  const expiresAt = Number(expiresAtRaw)
  if (!storeId || !Number.isFinite(expiresAt) || Date.now() > expiresAt) return null

  const expectedSignature = sign(`${storeId}.${expiresAtRaw}`)
  const signatureBuf = Buffer.from(signature)
  const expectedBuf = Buffer.from(expectedSignature)
  if (signatureBuf.length !== expectedBuf.length) return null
  if (!timingSafeEqual(signatureBuf, expectedBuf)) return null

  return storeId
}
