/**
 * Expected Sale Event Ids Tests
 *
 * Since combinable campaigns (D1) the POS and the storefront send the list of
 * campaigns they saw per line. Offline sales queued and carts built with an
 * older build still send the single-campaign field — the server must keep
 * reading it so those sales can still report PROMO_ENDED.
 */

import { describe, expect, it } from 'bun:test'

import { posOrderItemSchema } from '@/features/sales/schemas/order-creation.schema'
import { getExpectedSaleEventIds } from '@/features/sales/utils/get-expected-sale-event-ids'
import { storefrontOrderItemSchema } from '@/features/storefront/orders/schemas/create-storefront-order.schema'

describe('getExpectedSaleEventIds', () => {
  it('reads the list form', () => {
    expect(getExpectedSaleEventIds({ expectedSaleEventIds: ['e-10', 'e-20'] })).toEqual(['e-10', 'e-20'])
  })

  it('falls back to the single-campaign form', () => {
    expect(getExpectedSaleEventIds({ expectedSaleEventId: 'e-20' })).toEqual(['e-20'])
  })

  it('prefers the list when both are sent', () => {
    expect(getExpectedSaleEventIds({ expectedSaleEventIds: [], expectedSaleEventId: 'e-20' })).toEqual([])
  })

  it('returns undefined when the client sent neither', () => {
    expect(getExpectedSaleEventIds({ expectedSaleEventId: null })).toBeUndefined()
  })
})

describe('order item schemas accept both forms', () => {
  const posItem = { productId: 'p1', variantId: 'v1', quantity: 1, price: 1000, expectedUnitPrice: 800 }
  const storefrontItem = { productId: 'p1', variantId: 'v1', quantity: 1, expectedUnitPrice: 800 }

  it('POS: the list form', async () => {
    const item = await posOrderItemSchema.validate({ ...posItem, expectedSaleEventIds: ['e-10', 'e-20'] })
    expect(item.expectedSaleEventIds).toEqual(['e-10', 'e-20'])
  })

  it('POS: the legacy single-campaign form of a queued offline sale', async () => {
    const item = await posOrderItemSchema.validate({ ...posItem, expectedSaleEventId: 'e-20' })
    expect(item.expectedSaleEventId).toBe('e-20')
  })

  it('storefront: both forms', async () => {
    expect((await storefrontOrderItemSchema.validate({ ...storefrontItem, expectedSaleEventIds: ['e-20'] })).expectedSaleEventIds).toEqual(['e-20'])
    expect((await storefrontOrderItemSchema.validate({ ...storefrontItem, expectedSaleEventId: 'e-20' })).expectedSaleEventId).toBe('e-20')
  })
})
