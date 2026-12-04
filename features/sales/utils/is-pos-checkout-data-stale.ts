import { POS_CHECKOUT_DATA_MAX_AGE_MS } from '@/features/sales/constants/pos'

/**
 * Is POS Checkout Data Stale
 *
 * Whether the checkout data loaded at `loadedAt` is older than the allowed age. `null` (no
 * answer to measure) is never stale: the states without a list are covered by the retry. Strict:
 * at exactly the maximum age the data is still fresh.
 */
export function isPosCheckoutDataStale(loadedAt: number | null, now: number): boolean {
  if (loadedAt === null) return false
  return now - loadedAt > POS_CHECKOUT_DATA_MAX_AGE_MS
}
