/**
 * A random UUID v4, also on pages that aren't secure.
 *
 * `crypto.randomUUID()` only exists in secure contexts (HTTPS or localhost):
 * a POS opened over HTTP on the local network (`http://192.168.0.10:3000`)
 * doesn't have it. `crypto.getRandomValues` exists everywhere, so the UUID is
 * built from 16 random bytes with the version-4 and variant bits set — the
 * same thing randomUUID returns, and what the order schemas' `.uuid()` accept.
 */
export function randomUuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()

  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40 // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80 // variant 10xx
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
