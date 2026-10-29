import { timingSafeEqual } from 'node:crypto'

function safeEqual(received: string, expected: string): boolean {
  const receivedBuf = Buffer.from(received)
  const expectedBuf = Buffer.from(expected)
  return receivedBuf.length === expectedBuf.length && timingSafeEqual(receivedBuf, expectedBuf)
}

/**
 * Whether a scheduled-task request is allowed to run.
 *
 * Vercel Cron calls with GET and `Authorization: Bearer $CRON_SECRET`. The
 * routes also keep accepting their own `x-internal-secret` header (compared
 * against the route's legacy env var), so they can still be triggered by hand
 * or from another scheduler (e.g. Supabase pg_cron). With neither secret
 * configured, every request is rejected.
 */
export function isAuthorizedCronRequest(request: Request, legacySecret: string | undefined): boolean {
  const cronSecret = process.env.CRON_SECRET
  const authorization = request.headers.get('authorization')
  if (cronSecret && authorization && safeEqual(authorization, `Bearer ${cronSecret}`)) return true

  const internalSecret = request.headers.get('x-internal-secret')
  if (legacySecret && internalSecret && safeEqual(internalSecret, legacySecret)) return true

  return false
}
