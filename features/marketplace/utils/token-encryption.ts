/**
 * Token Encryption
 *
 * AES-256-GCM encryption for MercadoPago seller OAuth tokens at rest.
 * Unlike the platform's single `MP_ACCESS_TOKEN` (one env var, never
 * stored in the DB), split-payments stores one access/refresh token per
 * connected store — a DB read alone must not be enough to recover them.
 *
 * Encoding: base64(iv [12 bytes] + authTag [16 bytes] + ciphertext).
 *
 * @example
 * const encrypted = encryptToken(accessToken)
 * // ...later...
 * const accessToken = decryptToken(encrypted)
 */

import { createCipheriv, createDecipheriv, randomBytes } from 'crypto'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 12
const AUTH_TAG_LENGTH = 16

function getEncryptionKey(): Buffer {
  const key = process.env.MP_TOKEN_ENCRYPTION_KEY
  if (!key) {
    throw new Error('MP_TOKEN_ENCRYPTION_KEY environment variable is required')
  }

  const buffer = Buffer.from(key, 'base64')
  if (buffer.length !== 32) {
    throw new Error('MP_TOKEN_ENCRYPTION_KEY must decode to exactly 32 bytes (AES-256)')
  }

  return buffer
}

export function encryptToken(plainText: string): string {
  const key = getEncryptionKey()
  const iv = randomBytes(IV_LENGTH)

  const cipher = createCipheriv(ALGORITHM, key, iv)
  const ciphertext = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()

  return Buffer.concat([iv, authTag, ciphertext]).toString('base64')
}

export function decryptToken(encrypted: string): string {
  const key = getEncryptionKey()
  const raw = Buffer.from(encrypted, 'base64')

  const iv = raw.subarray(0, IV_LENGTH)
  const authTag = raw.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH)
  const ciphertext = raw.subarray(IV_LENGTH + AUTH_TAG_LENGTH)

  const decipher = createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(authTag)

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8')
}
