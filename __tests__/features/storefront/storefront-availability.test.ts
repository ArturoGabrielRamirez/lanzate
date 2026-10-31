/**
 * Online availability — pure rules (sales-full-audit-2026-10-28.md, M25)
 *
 * aggregateStorefrontAvailability turns per-branch numbers into what the store
 * shows (the sum) and what one order can take (the largest branch).
 */

import { describe, expect, it } from 'bun:test'

import { aggregateStorefrontAvailability, isStorefrontOutOfStock } from '@/features/storefront/utils/aggregate-storefront-availability'

const branch = (stock: number, extra: Partial<{ reserved: number; held: number; expired: number; lowStockThreshold: number }> = {}) => ({
  stock,
  reserved: 0,
  held: 0,
  expired: 0,
  lowStockThreshold: 5,
  ...extra,
})

describe('aggregateStorefrontAvailability', () => {
  it('sums the branches for the total and takes the largest one as the per-order cap', () => {
    expect(aggregateStorefrontAvailability(true, [branch(2), branch(1)])).toEqual({
      tracked: true,
      total: 3,
      maxPerOrder: 2,
      lowStockThreshold: 5,
    })
  })

  it('subtracts reservations, held and expired units per branch, never below 0', () => {
    expect(aggregateStorefrontAvailability(true, [branch(10, { reserved: 2, held: 3, expired: 1 }), branch(1, { reserved: 4 })])).toMatchObject({
      total: 4,
      maxPerOrder: 4,
    })
  })

  it('uses the highest threshold among the branches', () => {
    expect(aggregateStorefrontAvailability(true, [branch(1, { lowStockThreshold: 2 }), branch(1, { lowStockThreshold: 9 })])).toMatchObject({
      lowStockThreshold: 9,
    })
  })

  it('is 0 / 0 without stock rows', () => {
    expect(aggregateStorefrontAvailability(true, [])).toEqual({ tracked: true, total: 0, maxPerOrder: 0, lowStockThreshold: 0 })
  })

  it('is unlimited when the variant does not track stock', () => {
    expect(aggregateStorefrontAvailability(false, [branch(0)])).toEqual({ tracked: false })
  })
})

describe('isStorefrontOutOfStock', () => {
  it('only a tracked variant with nothing sellable is out of stock', () => {
    expect(isStorefrontOutOfStock({ tracked: true, total: 0, maxPerOrder: 0, lowStockThreshold: 0 })).toBe(true)
    expect(isStorefrontOutOfStock({ tracked: true, total: 1, maxPerOrder: 1, lowStockThreshold: 0 })).toBe(false)
    expect(isStorefrontOutOfStock({ tracked: false })).toBe(false)
    expect(isStorefrontOutOfStock(undefined)).toBe(false)
  })
})
