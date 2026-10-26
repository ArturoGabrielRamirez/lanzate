/**
 * Resolve Effective Price Action Tests
 *
 * The POS cart asks this action for a variant's campaign price. It used to be
 * callable without a session; it must now reject unauthenticated callers before
 * touching any pricing data.
 */

import { describe, expect, it, mock } from 'bun:test'

mock.module('@/features/auth/utils', () => ({
  requireAuth: mock(async () => {
    throw new Error('Not authenticated')
  }),
}))

describe('resolveEffectivePriceAction', () => {
  it('returns an error when there is no session', async () => {
    const { resolveEffectivePriceAction } = await import(
      '@/features/sale-events/actions/resolve-effective-price.action'
    )

    const result = await resolveEffectivePriceAction('variant-1', 'store-1')

    expect(result.hasError).toBe(true)
    expect(result.payload).toBeNull()
  })
})
