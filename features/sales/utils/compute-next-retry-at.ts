/**
 * Computes the ISO timestamp for the next retry attempt using exponential backoff.
 * Base: 2s, doubles per retry, capped at 60s.
 */
export function computeNextRetryAt(retryCount: number): string {
  const baseMs = 2_000
  const delay = Math.min(60_000, baseMs * Math.pow(2, retryCount))
  return new Date(Date.now() + delay).toISOString()
}
