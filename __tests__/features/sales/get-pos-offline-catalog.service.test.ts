/**
 * buildPosOfflineCatalogPage / getPosOfflineCatalogService Tests (offline, stage 3a, spec 4.2)
 *
 * - `Decimal` price to a number; the variant `cost` is never copied even if the row carries it.
 * - `label`: attribute values joined with " / ", null without attributes.
 * - Stock per branch grouped and summed (several rows of the same branch add up).
 * - The extra row (limit + 1) only says there is more: it is not returned; `nextCursor` is the id of the last
 *   returned product, or null on the last page.
 * - `createdAt` as ISO, first image url or null, barcode null.
 * - The service passes the params to the data layer and builds the page from its rows.
 * The data layer is mocked.
 */

import { Prisma } from '@prisma/client'
import { beforeEach, describe, expect, it, mock } from 'bun:test'

import type { PosOfflineCatalogRow } from '@/features/sales/data/get-pos-offline-catalog.data'

let rows: PosOfflineCatalogRow[] = []
const dataCalls: Array<{ storeId: string; cursor: string | null; limit: number }> = []
mock.module('@/features/sales/data/get-pos-offline-catalog.data', () => ({
  getPosOfflineCatalogData: async (params: { storeId: string; cursor: string | null; limit: number }) => {
    dataCalls.push(params)
    return rows
  },
}))

const { buildPosOfflineCatalogPage, getPosOfflineCatalogService } = await import(
  '@/features/sales/services/get-pos-offline-catalog.service'
)

type VariantRow = PosOfflineCatalogRow['variants'][number]

function variant(overrides: Partial<Record<string, unknown>> = {}): VariantRow {
  return {
    id: 'v1',
    sku: 'SKU-1',
    barcode: null,
    price: new Prisma.Decimal('1234.5'),
    trackInventory: true,
    attributeValues: [],
    inventory: [],
    ...overrides,
  } as unknown as VariantRow
}

function product(id: string, overrides: Partial<Record<string, unknown>> = {}): PosOfflineCatalogRow {
  return {
    id,
    name: `Product ${id}`,
    createdAt: new Date('2026-12-01T10:20:30.000Z'),
    isDigital: false,
    trackInventory: true,
    images: [],
    variants: [variant()],
    ...overrides,
  } as unknown as PosOfflineCatalogRow
}

beforeEach(() => {
  rows = []
  dataCalls.length = 0
})

describe('buildPosOfflineCatalogPage: mapping', () => {
  it('converts the Decimal price to a number', () => {
    const page = buildPosOfflineCatalogPage([product('p1')], 50)

    expect(page.products[0].variants[0].price).toBe(1234.5)
    expect(typeof page.products[0].variants[0].price).toBe('number')
  })

  it('copies the product fields, ISO createdAt, first image url', () => {
    const page = buildPosOfflineCatalogPage(
      [product('p1', { isDigital: true, trackInventory: false, images: [{ url: 'https://img/1.png' }] })],
      50,
    )

    expect(page.products[0]).toMatchObject({
      id: 'p1',
      name: 'Product p1',
      imageUrl: 'https://img/1.png',
      isDigital: true,
      trackInventory: false,
      createdAt: '2026-12-01T10:20:30.000Z',
    })
  })

  it('imageUrl is null without images; barcode stays null or its value', () => {
    const page = buildPosOfflineCatalogPage(
      [product('p1', { variants: [variant({ barcode: '779123' }), variant({ id: 'v2', barcode: null })] })],
      50,
    )

    expect(page.products[0].imageUrl).toBeNull()
    expect(page.products[0].variants.map((v) => v.barcode)).toEqual(['779123', null])
  })

  it('label joins the attribute values with " / " and is null without attributes', () => {
    const page = buildPosOfflineCatalogPage(
      [
        product('p1', {
          variants: [
            variant({ attributeValues: [{ attributeValue: { value: 'Rojo' } }, { attributeValue: { value: 'M' } }] }),
            variant({ id: 'v2', attributeValues: [{ attributeValue: { value: 'Azul' } }] }),
            variant({ id: 'v3', attributeValues: [] }),
          ],
        }),
      ],
      50,
    )

    expect(page.products[0].variants.map((v) => v.label)).toEqual(['Rojo / M', 'Azul', null])
  })

  it('stock per branch is grouped and summed', () => {
    const page = buildPosOfflineCatalogPage(
      [
        product('p1', {
          variants: [
            variant({
              inventory: [
                { branchId: 'b1', quantity: 3 },
                { branchId: 'b2', quantity: 5 },
                { branchId: 'b1', quantity: 4 },
              ],
            }),
            variant({ id: 'v2', inventory: [] }),
          ],
        }),
      ],
      50,
    )

    expect(page.products[0].variants[0].stockByBranch).toEqual({ b1: 7, b2: 5 })
    expect(page.products[0].variants[1].stockByBranch).toEqual({})
  })

  it('a product without variants maps to an empty variants list', () => {
    const page = buildPosOfflineCatalogPage([product('p1', { variants: [] })], 50)

    expect(page.products[0].variants).toEqual([])
  })

  it('never copies the cost, even if the row carries it', () => {
    const page = buildPosOfflineCatalogPage(
      [product('p1', { variants: [variant({ cost: new Prisma.Decimal('99') })] })],
      50,
    )

    expect(JSON.stringify(page)).not.toContain('cost')
    expect(Object.keys(page.products[0].variants[0]).sort()).toEqual([
      'barcode',
      'id',
      'label',
      'price',
      'sku',
      'stockByBranch',
      'trackInventory',
    ])
  })

  it('generatedAt is an ISO date', () => {
    const page = buildPosOfflineCatalogPage([], 50)

    expect(new Date(page.generatedAt).toISOString()).toBe(page.generatedAt)
  })
})

describe('buildPosOfflineCatalogPage: paging', () => {
  it('an empty page has no products and no cursor', () => {
    const page = buildPosOfflineCatalogPage([], 50)

    expect(page.products).toEqual([])
    expect(page.nextCursor).toBeNull()
  })

  it('fewer rows than the limit: all returned, nextCursor null', () => {
    const page = buildPosOfflineCatalogPage([product('a'), product('b')], 50)

    expect(page.products.map((p) => p.id)).toEqual(['a', 'b'])
    expect(page.nextCursor).toBeNull()
  })

  it('exactly the limit rows: nextCursor null (there is no extra row)', () => {
    const rows50 = Array.from({ length: 50 }, (_, i) => product(`p${i}`))

    const page = buildPosOfflineCatalogPage(rows50, 50)

    expect(page.products).toHaveLength(50)
    expect(page.nextCursor).toBeNull()
  })

  it('limit + 1 rows: the extra is dropped and nextCursor is the id of the last returned product', () => {
    const rows51 = Array.from({ length: 51 }, (_, i) => product(`p${i}`))

    const page = buildPosOfflineCatalogPage(rows51, 50)

    expect(page.products).toHaveLength(50)
    expect(page.products[49].id).toBe('p49')
    expect(page.products.map((p) => p.id)).not.toContain('p50')
    expect(page.nextCursor).toBe('p49')
  })
})

describe('getPosOfflineCatalogService', () => {
  it('passes the params to the data layer and builds the page from its rows', async () => {
    rows = [product('p1'), product('p2'), product('p3')]

    const page = await getPosOfflineCatalogService({ storeId: 'store-1', cursor: 'p0', limit: 2 })

    expect(dataCalls).toEqual([{ storeId: 'store-1', cursor: 'p0', limit: 2 }])
    expect(page.products.map((p) => p.id)).toEqual(['p1', 'p2'])
    expect(page.nextCursor).toBe('p2')
  })
})
