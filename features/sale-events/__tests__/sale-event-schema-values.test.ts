/**
 * Sale Event Schema — Discount Values
 *
 * Verifies the campaign form rules that back the single price rule:
 * - COMBO_PRICE can no longer be created (combos are disabled until bundle proration exists).
 * - A fixed price must be greater than 0 (no accidental "free" campaigns).
 * - A percentage must be between 0.01 and 100 (100% is an explicit "free" campaign).
 */

import { describe, expect, it } from 'bun:test'

import { createSaleEventSchema } from '@/features/sale-events/schemas'

const base = {
  name: 'Promo',
  scope: 'ALL_STORE',
  startAt: new Date('2026-10-01T00:00:00Z'),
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
