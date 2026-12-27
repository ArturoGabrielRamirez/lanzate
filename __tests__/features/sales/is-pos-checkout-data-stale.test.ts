/**
 * isPosCheckoutDataStale (fast-load stage 9b, spec 4.7): the age limit of the checkout data.
 * Strict: at exactly the maximum age the data is still fresh; `null` is never stale.
 */

import { describe, expect, it } from 'bun:test'

import { POS_CHECKOUT_DATA_MAX_AGE_MS } from '@/features/sales/constants/pos'
import { isPosCheckoutDataStale } from '@/features/sales/utils/is-pos-checkout-data-stale'

const T = 1_700_000_000_000

describe('isPosCheckoutDataStale', () => {
  it('the limit is 10 minutes', () => {
    expect(POS_CHECKOUT_DATA_MAX_AGE_MS).toBe(10 * 60 * 1000)
  })

  it('null (no answer to measure) is never stale, however late it is', () => {
    expect(isPosCheckoutDataStale(null, T)).toBe(false)
    expect(isPosCheckoutDataStale(null, Number.MAX_SAFE_INTEGER)).toBe(false)
  })

  it('just loaded and a little later: fresh', () => {
    expect(isPosCheckoutDataStale(T, T)).toBe(false)
    expect(isPosCheckoutDataStale(T, T + 1)).toBe(false)
    expect(isPosCheckoutDataStale(T, T + 5 * 60 * 1000)).toBe(false)
  })

  it('1 ms under 10 minutes: fresh', () => {
    expect(isPosCheckoutDataStale(T, T + POS_CHECKOUT_DATA_MAX_AGE_MS - 1)).toBe(false)
  })

  it('exactly 10 minutes: still fresh (strict)', () => {
    expect(isPosCheckoutDataStale(T, T + POS_CHECKOUT_DATA_MAX_AGE_MS)).toBe(false)
  })

  it('1 ms over 10 minutes: stale', () => {
    expect(isPosCheckoutDataStale(T, T + POS_CHECKOUT_DATA_MAX_AGE_MS + 1)).toBe(true)
  })

  it('much later: stale', () => {
    expect(isPosCheckoutDataStale(T, T + 24 * 60 * 60 * 1000)).toBe(true)
  })

  it('a clock that went backwards (now before loadedAt) is not stale', () => {
    expect(isPosCheckoutDataStale(T, T - 1000)).toBe(false)
  })
})
