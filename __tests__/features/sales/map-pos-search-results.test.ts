/**
 * mapPosSearchResults Tests (POS fast load, stage 6)
 *
 * Equivalent to the `variantResults` the page used to build:
 * - One row per variant, flattened across products.
 * - Campaign price and name only when there is a campaign.
 * - totalStock = available + expired, or rawBranchStock when the stock part is missing.
 * - expiredStock 0 without stock part.
 * - trackInventory from the stock part, else product && variant.
 */

import { describe, expect, it } from 'bun:test'

import type { PosSearchProduct, PosSearchVariant } from '@/features/sales/types/pos-search.types'
import { mapPosSearchResults } from '@/features/sales/utils/map-pos-search-results'

function variant(overrides: Partial<PosSearchVariant> = {}): PosSearchVariant {
  return {
    id: 'v1',
    sku: 'SKU-1',
    price: 1000,
    trackInventory: true,
    label: null,
    rawBranchStock: 9,
    campaign: null,
    stock: null,
    ...overrides,
  }
}

function product(variants: PosSearchVariant[], overrides: Partial<PosSearchProduct> = {}): PosSearchProduct {
  return { id: 'p1', name: 'Remera', imageUrl: null, isDigital: false, trackInventory: true, variants, ...overrides }
}

describe('mapPosSearchResults', () => {
  it('an empty response gives an empty list', () => {
    expect(mapPosSearchResults([])).toEqual([])
  })

  it('maps the base fields of a variant', () => {
    const [row] = mapPosSearchResults([
      product([variant({ label: 'Rojo / M' })], { imageUrl: 'https://img/1.png', isDigital: true }),
    ])

    expect(row).toMatchObject({
      variantId: 'v1',
      productId: 'p1',
      productName: 'Remera',
      sku: 'SKU-1',
      price: 1000,
      cost: 0,
      imageUrl: 'https://img/1.png',
      isDigital: true,
      variantLabel: 'Rojo / M',
    })
  })

  it('flattens several variants of several products in order', () => {
    const rows = mapPosSearchResults([
      product([variant({ id: 'v1' }), variant({ id: 'v2' })], { id: 'p1' }),
      product([variant({ id: 'v3' })], { id: 'p2' }),
    ])

    expect(rows.map((r) => [r.productId, r.variantId])).toEqual([
      ['p1', 'v1'],
      ['p1', 'v2'],
      ['p2', 'v3'],
    ])
  })

  it('a product without variants gives no rows', () => {
    expect(mapPosSearchResults([product([])])).toEqual([])
  })

  it('without a campaign there is no eventPrice nor activeEventName', () => {
    const [row] = mapPosSearchResults([product([variant({ campaign: null })])])

    expect('eventPrice' in row).toBe(false)
    expect('activeEventName' in row).toBe(false)
    expect(row.price).toBe(1000)
  })

  it('with a campaign: eventPrice and activeEventName, and the list price stays', () => {
    const [row] = mapPosSearchResults([
      product([variant({ campaign: { effectivePrice: 750, eventName: 'Black Friday' } })]),
    ])

    expect(row.eventPrice).toBe(750)
    expect(row.activeEventName).toBe('Black Friday')
    expect(row.price).toBe(1000)
  })

  it('totalStock is available + expired and expiredStock the expired units', () => {
    const [row] = mapPosSearchResults([
      product([variant({ stock: { tracked: true, available: 3, expired: 2 } })]),
    ])

    expect(row.totalStock).toBe(5)
    expect(row.expiredStock).toBe(2)
  })

  it('without the stock part: totalStock is rawBranchStock and expiredStock 0', () => {
    const [row] = mapPosSearchResults([product([variant({ stock: null, rawBranchStock: 12 })])])

    expect(row.totalStock).toBe(12)
    expect(row.expiredStock).toBe(0)
  })

  it('stock 0 is kept as 0 (not replaced by rawBranchStock)', () => {
    const [row] = mapPosSearchResults([
      product([variant({ stock: { tracked: true, available: 0, expired: 0 }, rawBranchStock: 12 })]),
    ])

    expect(row.totalStock).toBe(0)
  })

  it('trackInventory comes from the stock part when there is one', () => {
    const [unlimited] = mapPosSearchResults([
      product([variant({ stock: { tracked: false, available: 0, expired: 0 } })], { trackInventory: true }),
    ])
    const [tracked] = mapPosSearchResults([
      product([variant({ trackInventory: false, stock: { tracked: true, available: 1, expired: 0 } })], { trackInventory: false }),
    ])

    expect(unlimited.trackInventory).toBe(false)
    expect(tracked.trackInventory).toBe(true)
  })

  it('without the stock part: trackInventory is product && variant', () => {
    const rows = mapPosSearchResults([
      product([variant({ id: 'a', trackInventory: true })], { trackInventory: true }),
      product([variant({ id: 'b', trackInventory: false })], { trackInventory: true }),
      product([variant({ id: 'c', trackInventory: true })], { trackInventory: false }),
    ])

    expect(rows.map((r) => r.trackInventory)).toEqual([true, false, false])
  })
})
