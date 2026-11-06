/**
 * Sale Event Schema — Discount Values and Scope (D5)
 *
 * Verifies the campaign form rules that back the single price rule:
 * - COMBO_PRICE can no longer be created (combos are disabled until bundle proration exists).
 * - A fixed price must be greater than 0 (no accidental "free" campaigns).
 * - A percentage must be between 0.01 and 100 (100% is an explicit "free" campaign,
 *   allowed at the schema level — the screen confirms it before submitting, D5).
 * - A fixed price can never target the whole store (D5): too easy to wreck
 *   every price in the store with one typo, and it has no real use.
 */

import { describe, expect, it } from 'bun:test'

import { createSaleEventSchema } from '@/features/sale-events/schemas'

const base = {
  name: 'Promo',
  scope: 'SPECIFIC_PRODUCTS',
  productIds: ['p1'],
  startAt: '2026-10-01',
  endAt: null,
}

async function isValid(input: Record<string, unknown>) {
  return createSaleEventSchema.isValid({ ...base, ...input })
}

describe('createSaleEventSchema — discount values', () => {
  it('rejects COMBO_PRICE', async () => {
    expect(await isValid({ discountType: 'COMBO_PRICE', value: 10 })).toBe(false)
  })

  it('rejects a fixed price of 0', async () => {
    expect(await isValid({ discountType: 'FIXED_PRICE', value: 0 })).toBe(false)
  })

  it('accepts a positive fixed price', async () => {
    expect(await isValid({ discountType: 'FIXED_PRICE', value: 0.01 })).toBe(true)
  })

  it('rejects a percentage of 0', async () => {
    expect(await isValid({ discountType: 'PERCENTAGE', value: 0 })).toBe(false)
  })

  it('accepts a 100% campaign', async () => {
    expect(await isValid({ discountType: 'PERCENTAGE', value: 100 })).toBe(true)
  })

  it('rejects a percentage above 100', async () => {
    expect(await isValid({ discountType: 'PERCENTAGE', value: 101 })).toBe(false)
  })
})

describe('createSaleEventSchema — no fixed price on the whole store (D5)', () => {
  it('rejects FIXED_PRICE with ALL_STORE', async () => {
    expect(await isValid({ discountType: 'FIXED_PRICE', value: 500, scope: 'ALL_STORE' })).toBe(false)
  })

  it('accepts FIXED_PRICE with SPECIFIC_PRODUCTS', async () => {
    expect(await isValid({ discountType: 'FIXED_PRICE', value: 500, scope: 'SPECIFIC_PRODUCTS', productIds: ['p1'] })).toBe(true)
  })

  it('accepts PERCENTAGE with ALL_STORE — the rule only blocks fixed price', async () => {
    expect(await isValid({ discountType: 'PERCENTAGE', value: 20, scope: 'ALL_STORE' })).toBe(true)
  })
})

describe('createSaleEventSchema — calendar dates (D6)', () => {
  it('rejects a non-date string', async () => {
    expect(await isValid({ discountType: 'PERCENTAGE', value: 20, startAt: '2026/10/01' })).toBe(false)
  })

  it('rejects an end date before the start date', async () => {
    expect(await isValid({ discountType: 'PERCENTAGE', value: 20, startAt: '2026-10-15', endAt: '2026-10-10' })).toBe(false)
  })

  it('accepts the same day for start and end — a one-day promo', async () => {
    expect(await isValid({ discountType: 'PERCENTAGE', value: 20, startAt: '2026-10-15', endAt: '2026-10-15' })).toBe(true)
  })

  it('accepts no end date (open-ended)', async () => {
    expect(await isValid({ discountType: 'PERCENTAGE', value: 20, endAt: null })).toBe(true)
  })
})
