/**
 * searchPosProductsService Tests (POS fast load, stage 6)
 *
 * - The text is cut to 100 characters and trimmed at the end (a cut that leaves a
 *   trailing space does not change the ILIKE; exactly 100 stays the same).
 * - Campaign price only when a campaign applies; list price otherwise.
 * - Sellable stock (available + expired) comes from the stock part; without
 *   control of stock it is unlimited.
 * - A failed price part gives list prices; a failed stock part (or no branch)
 *   gives `stock: null` so the client uses `rawBranchStock`.
 * - `rawBranchStock` is the sum of the inventory rows the data layer returned,
 *   and the data layer receives the branch (or null) so it can filter the same
 *   way as the product list (the real filter is covered by the dbtest).
 * - Without variants nothing is asked for prices or stock.
 * The data layer and the price service are mocked.
 */

import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'

import type { PosStockAvailability } from '@/features/sales/types/order-stock.types'

type Row = {
  id: string
  name: string
  isDigital: boolean
  trackInventory: boolean
  images: Array<{ url: string }>
  variants: Array<{
    id: string
    sku: string
    price: { toNumber: () => number }
    trackInventory: boolean
    attributeValues: Array<{ attributeValue: { value: string } }>
    inventory: Array<{ quantity: number }>
  }>
}

let rows: Row[] = []
const searchCalls: Array<{ storeId: string; branchId: string | null; search: string }> = []
mock.module('@/features/sales/data/search-pos-products.data', () => ({
  searchPosProductsData: async (params: { storeId: string; branchId: string | null; search: string }) => {
    searchCalls.push(params)
    return rows
  },
  getPosSearchStockData: async (variantIds: string[], branchId: string, storeId: string) => {
    stockCalls.push({ variantIds, branchId, storeId })
    return stockImpl(variantIds)
  },
}))

const stockCalls: Array<{ variantIds: string[]; branchId: string; storeId: string }> = []
let stockImpl: (variantIds: string[]) => Promise<Record<string, PosStockAvailability>> = async () => ({})

const priceCalls: Array<{ items: Array<{ variantId: string; productId: string }>; storeId: string }> = []
let priceImpl: () => Promise<Map<string, unknown>> = async () => new Map()
mock.module('@/features/sale-events/services/resolve-effective-prices-batch.service', () => ({
  resolveEffectivePricesBatch: async (items: Array<{ variantId: string; productId: string }>, storeId: string) => {
    priceCalls.push({ items, storeId })
    return priceImpl()
  },
}))

// Loaded after the mocks above
const { searchPosProductsService, truncatePosSearchQuery, buildPosSearchProducts } = await import(
  '@/features/sales/services/search-pos-products.service'
)

function variant(id: string, overrides: Partial<Row['variants'][number]> = {}): Row['variants'][number] {
  return {
    id,
    sku: `SKU-${id}`,
    price: { toNumber: () => 1000 },
    trackInventory: true,
    attributeValues: [],
    inventory: [],
    ...overrides,
  }
}

function product(id: string, variants: Row['variants'], overrides: Partial<Row> = {}): Row {
  return { id, name: `Producto ${id}`, isDigital: false, trackInventory: true, images: [], variants, ...overrides }
}

function availability(overrides: Partial<PosStockAvailability> = {}): PosStockAvailability {
  return { tracked: true, stock: 5, reserved: 0, available: 5, expired: 0, ...overrides } as PosStockAvailability
}

function priceOf(effectivePrice: number, eventName: string | null) {
  return { listPrice: 1000, effectivePrice, saleEventIds: eventName ? ['ev-1'] : [], eventName }
}

const params = { storeId: 'store-1', branchId: 'branch-1' as string | null, query: 'remera' }

beforeEach(() => {
  rows = []
  searchCalls.length = 0
  stockCalls.length = 0
  priceCalls.length = 0
  stockImpl = async () => ({})
  priceImpl = async () => new Map()
})

describe('truncatePosSearchQuery', () => {
  it('leaves a text of exactly 100 characters unchanged', () => {
    const text = 'a'.repeat(100)
    expect(truncatePosSearchQuery(text)).toBe(text)
  })

  it('cuts a longer text to 100 characters', () => {
    expect(truncatePosSearchQuery('a'.repeat(250))).toBe('a'.repeat(100))
  })

  it('a text whose 100th character is a space arrives without the trailing space', () => {
    const text = `${'a'.repeat(99)} ${'b'.repeat(30)}`
    expect(text[99]).toBe(' ')
    expect(truncatePosSearchQuery(text)).toBe('a'.repeat(99))
  })

  it('a cut that leaves several trailing spaces removes all of them', () => {
    const text = `${'a'.repeat(97)}   ${'b'.repeat(30)}`
    expect(truncatePosSearchQuery(text)).toBe('a'.repeat(97))
  })

  it('a short text is unchanged', () => {
    expect(truncatePosSearchQuery('remera azul')).toBe('remera azul')
  })
})

describe('searchPosProductsService', () => {
  it('sends the truncated text to the data layer with the store and the branch', async () => {
    const long = `${'x'.repeat(99)} ${'y'.repeat(50)}`
    await searchPosProductsService({ ...params, query: long })

    expect(searchCalls).toEqual([{ storeId: 'store-1', branchId: 'branch-1', search: 'x'.repeat(99) }])
  })

  it('sends the text unchanged when it has exactly 100 characters', async () => {
    const exact = 'z'.repeat(100)
    await searchPosProductsService({ ...params, query: exact })

    expect(searchCalls[0].search).toBe(exact)
  })

  it('happy path: list price, campaign price, stock and label', async () => {
    rows = [
      product(
        'p1',
        [
          variant('v1', { attributeValues: [{ attributeValue: { value: 'Rojo' } }, { attributeValue: { value: 'M' } }] }),
          variant('v2'),
        ],
        { images: [{ url: 'https://img/1.png' }] },
      ),
    ]
    priceImpl = async () => new Map([['v1', priceOf(800, 'Black Friday')], ['v2', priceOf(1000, null)]])
    stockImpl = async () => ({ v1: availability({ available: 3, expired: 2 }), v2: availability({ available: 0 }) })

    const result = await searchPosProductsService(params)

    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ id: 'p1', name: 'Producto p1', imageUrl: 'https://img/1.png', isDigital: false, trackInventory: true })
    expect(result[0].variants[0]).toMatchObject({
      id: 'v1',
      sku: 'SKU-v1',
      price: 1000,
      label: 'Rojo / M',
      campaign: { effectivePrice: 800, eventName: 'Black Friday' },
      stock: { tracked: true, available: 3, expired: 2 },
    })
    // No campaign: the list price stays and `campaign` is null
    expect(result[0].variants[1]).toMatchObject({ id: 'v2', label: null, campaign: null, stock: { tracked: true, available: 0, expired: 0 } })
    expect(priceCalls[0].storeId).toBe('store-1')
    expect(priceCalls[0].items).toEqual([
      { variantId: 'v1', productId: 'p1' },
      { variantId: 'v2', productId: 'p1' },
    ])
    expect(stockCalls).toEqual([{ variantIds: ['v1', 'v2'], branchId: 'branch-1', storeId: 'store-1' }])
  })

  it('an expired lot is reported in `stock.expired`', async () => {
    rows = [product('p1', [variant('v1')])]
    stockImpl = async () => ({ v1: availability({ available: 0, expired: 4 }) })

    const result = await searchPosProductsService(params)

    expect(result[0].variants[0].stock).toEqual({ tracked: true, available: 0, expired: 4 })
  })

  it('a variant without stock control comes with tracked false', async () => {
    rows = [product('p1', [variant('v1', { trackInventory: false })])]
    stockImpl = async () => ({ v1: availability({ tracked: false, available: 0 }) })

    const result = await searchPosProductsService(params)

    expect(result[0].variants[0].stock?.tracked).toBe(false)
  })

  it('a failed price part gives list prices (campaign null) and keeps the stock', async () => {
    const consoleError = spyOn(console, 'error').mockImplementation(() => {})
    rows = [product('p1', [variant('v1')])]
    priceImpl = async () => { throw new Error('prices down') }
    stockImpl = async () => ({ v1: availability({ available: 7 }) })

    const result = await searchPosProductsService(params)

    expect(result[0].variants[0].campaign).toBeNull()
    expect(result[0].variants[0].price).toBe(1000)
    expect(result[0].variants[0].stock).toEqual({ tracked: true, available: 7, expired: 0 })
    consoleError.mockRestore()
  })

  it('a failed stock part gives stock null and keeps the campaign (the client uses rawBranchStock)', async () => {
    const consoleError = spyOn(console, 'error').mockImplementation(() => {})
    rows = [product('p1', [variant('v1', { inventory: [{ quantity: 2 }, { quantity: 3 }] })])]
    priceImpl = async () => new Map([['v1', priceOf(900, 'Oferta')]])
    stockImpl = async () => { throw new Error('NOT_FOUND') }

    const result = await searchPosProductsService(params)

    expect(result[0].variants[0].stock).toBeNull()
    expect(result[0].variants[0].rawBranchStock).toBe(5)
    expect(result[0].variants[0].campaign).toEqual({ effectivePrice: 900, eventName: 'Oferta' })
    consoleError.mockRestore()
  })

  it('both parts failing still returns the products (list price, raw stock)', async () => {
    const consoleError = spyOn(console, 'error').mockImplementation(() => {})
    rows = [product('p1', [variant('v1', { inventory: [{ quantity: 4 }] })])]
    priceImpl = async () => { throw new Error('prices down') }
    stockImpl = async () => { throw new Error('stock down') }

    const result = await searchPosProductsService(params)

    expect(result[0].variants[0]).toMatchObject({ campaign: null, stock: null, rawBranchStock: 4 })
    consoleError.mockRestore()
  })

  it('with a branch: the data layer receives it and the stock part is asked for', async () => {
    rows = [product('p1', [variant('v1', { inventory: [{ quantity: 6 }] })])]

    await searchPosProductsService({ ...params, branchId: 'branch-9' })

    expect(searchCalls[0].branchId).toBe('branch-9')
    expect(stockCalls).toHaveLength(1)
    expect(stockCalls[0].branchId).toBe('branch-9')
  })

  it('without a branch: the data layer receives null, no stock part, and rawBranchStock sums every inventory row returned', async () => {
    rows = [product('p1', [variant('v1', { inventory: [{ quantity: 6 }, { quantity: 4 }, { quantity: 1 }] })])]

    const result = await searchPosProductsService({ ...params, branchId: null })

    expect(searchCalls[0].branchId).toBeNull()
    expect(stockCalls).toEqual([])
    expect(priceCalls).toHaveLength(1)
    expect(result[0].variants[0].stock).toBeNull()
    expect(result[0].variants[0].rawBranchStock).toBe(11)
  })

  it('a variant with no inventory rows has rawBranchStock 0', async () => {
    rows = [product('p1', [variant('v1', { inventory: [] })])]

    const result = await searchPosProductsService({ ...params, branchId: null })

    expect(result[0].variants[0].rawBranchStock).toBe(0)
  })

  it('no products: an empty list and neither prices nor stock are asked for', async () => {
    rows = []

    const result = await searchPosProductsService(params)

    expect(result).toEqual([])
    expect(priceCalls).toEqual([])
    expect(stockCalls).toEqual([])
  })

  it('products without variants: nothing is asked for prices or stock', async () => {
    rows = [product('p1', [])]

    const result = await searchPosProductsService(params)

    expect(result).toHaveLength(1)
    expect(result[0].variants).toEqual([])
    expect(priceCalls).toEqual([])
    expect(stockCalls).toEqual([])
  })

  it('a product without images has imageUrl null', async () => {
    rows = [product('p1', [variant('v1')], { images: [] })]

    const result = await searchPosProductsService(params)

    expect(result[0].imageUrl).toBeNull()
  })
})

describe('buildPosSearchProducts', () => {
  it('without prices and without stock: list price, campaign null, stock null', () => {
    const result = buildPosSearchProducts([product('p1', [variant('v1')])] as never, null, null)

    expect(result[0].variants[0]).toMatchObject({ price: 1000, campaign: null, stock: null })
  })

  it('a price entry without eventName is not a campaign', () => {
    const result = buildPosSearchProducts(
      [product('p1', [variant('v1')])] as never,
      { v1: priceOf(1000, null) },
      null,
    )

    expect(result[0].variants[0].campaign).toBeNull()
  })
})
