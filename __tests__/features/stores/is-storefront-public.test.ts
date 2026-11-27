/**
 * Is Storefront Public Tests
 *
 * The one rule for "store visible": the public storefront is on and the store
 * is not closed. The public storefront and the store session handoff share it.
 */

import { describe, expect, it } from 'bun:test'

import { isStorefrontPublic } from '@/features/stores/utils/is-storefront-public'

describe('isStorefrontPublic', () => {
  it('is true when enabled and not closed', () => {
    expect(isStorefrontPublic({ storefrontEnabled: true, deletedAt: null })).toBe(true)
  })

  it('is false when the store is closed (deletedAt set)', () => {
    expect(isStorefrontPublic({ storefrontEnabled: true, deletedAt: new Date('2026-01-01') })).toBe(false)
  })

  it('is false when the public storefront is off (hidden)', () => {
    expect(isStorefrontPublic({ storefrontEnabled: false, deletedAt: null })).toBe(false)
  })

  it('is false when closed and hidden', () => {
    expect(isStorefrontPublic({ storefrontEnabled: false, deletedAt: new Date('2026-01-01') })).toBe(false)
  })
})
