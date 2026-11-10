/**
 * Order Limits Schema Tests
 *
 * orderLimitsSchema checks the minimum (POS and online) and the online maximum
 * order amount together, every time either one is saved
 * (sales-bajo-checkout-unused-settings.md, M6): amounts between 0 and the
 * largest total an order can hold, the maximum above 0, and strictly above
 * the minimum when both are set.
 */

import { describe, expect, it } from 'bun:test'

import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order'
import { CHECKOUT_SETTINGS_ERROR_MESSAGES } from '@/features/stores/constants/messages'
import { orderLimitsSchema } from '@/features/stores/schemas/checkout-settings.schema'

async function errorOf(value: unknown): Promise<string | null> {
  try {
    await orderLimitsSchema.validate(value)
    return null
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

describe('orderLimitsSchema', () => {
  it('accepts no limits, only a minimum or only a maximum', async () => {
    expect(await errorOf({ minimumOrderAmount: null, maximumOrderAmount: null })).toBeNull()
    expect(await errorOf({ minimumOrderAmount: 0, maximumOrderAmount: null })).toBeNull()
    expect(await errorOf({ minimumOrderAmount: 5000, maximumOrderAmount: null })).toBeNull()
    expect(await errorOf({ minimumOrderAmount: null, maximumOrderAmount: 50000 })).toBeNull()
  })

  it('accepts a maximum above the minimum, by one cent', async () => {
    expect(await errorOf({ minimumOrderAmount: 10000, maximumOrderAmount: 10000.01 })).toBeNull()
  })

  it('rejects a maximum equal to or below the minimum', async () => {
    expect(await errorOf({ minimumOrderAmount: 10000, maximumOrderAmount: 10000 })).toBe(CHECKOUT_SETTINGS_ERROR_MESSAGES.MAXIMUM_NOT_ABOVE_MINIMUM)
    expect(await errorOf({ minimumOrderAmount: 10000, maximumOrderAmount: 8000 })).toBe(CHECKOUT_SETTINGS_ERROR_MESSAGES.MAXIMUM_NOT_ABOVE_MINIMUM)
  })

  it('compares in cents, as the columns store them', async () => {
    expect(await errorOf({ minimumOrderAmount: 10000, maximumOrderAmount: 10000.001 })).toBe(CHECKOUT_SETTINGS_ERROR_MESSAGES.MAXIMUM_NOT_ABOVE_MINIMUM)
  })

  it('rejects a maximum of 0 or negative', async () => {
    expect(await errorOf({ minimumOrderAmount: null, maximumOrderAmount: 0 })).toBe(CHECKOUT_SETTINGS_ERROR_MESSAGES.INVALID_AMOUNT)
    expect(await errorOf({ minimumOrderAmount: null, maximumOrderAmount: -1 })).toBe(CHECKOUT_SETTINGS_ERROR_MESSAGES.INVALID_AMOUNT)
  })

  it('rejects a negative minimum (the old action saved it as it came)', async () => {
    expect(await errorOf({ minimumOrderAmount: -100, maximumOrderAmount: null })).toBe(CHECKOUT_SETTINGS_ERROR_MESSAGES.INVALID_AMOUNT)
  })

  it('rejects amounts above what an order can hold', async () => {
    expect(await errorOf({ minimumOrderAmount: null, maximumOrderAmount: ORDER_MAX_TOTAL })).toBeNull()
    expect(await errorOf({ minimumOrderAmount: null, maximumOrderAmount: 100_000_000 })).toBe(CHECKOUT_SETTINGS_ERROR_MESSAGES.INVALID_AMOUNT)
    expect(await errorOf({ minimumOrderAmount: 100_000_000, maximumOrderAmount: null })).toBe(CHECKOUT_SETTINGS_ERROR_MESSAGES.INVALID_AMOUNT)
  })

  it('rejects something that is not a number', async () => {
    expect(await errorOf({ minimumOrderAmount: 'abc', maximumOrderAmount: null })).toBe(CHECKOUT_SETTINGS_ERROR_MESSAGES.INVALID_AMOUNT)
    expect(await errorOf({ minimumOrderAmount: null, maximumOrderAmount: Number.NaN })).toBe(CHECKOUT_SETTINGS_ERROR_MESSAGES.INVALID_AMOUNT)
  })
})
