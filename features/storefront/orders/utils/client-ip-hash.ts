import { createHmac } from 'node:crypto'

import { headers } from 'next/headers'

/**
 * HMAC of the buyer's IP, to limit fake orders per IP (block 3) without ever
 * storing the IP itself. Needs ORDER_IP_HASH_SECRET; without it (or without a
 * forwarded IP, e.g. in tests) returns null and the per-IP limits are skipped.
 */
export async function getClientIpHash(): Promise<string | null> {
  const secret = process.env.ORDER_IP_HASH_SECRET
  if (!secret) return null

  const headerList = await headers()
  const ip = headerList.get('x-forwarded-for')?.split(',')[0]?.trim() || headerList.get('x-real-ip')?.trim()
  if (!ip) return null

  return createHmac('sha256', secret).update(ip).digest('hex')
}
