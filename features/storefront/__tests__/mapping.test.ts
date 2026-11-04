/**
 * Unit tests for the grid's "Sin stock" rule (Hallazgo 3, M25)
 *
 * The rule now reads the online availability (getStorefrontAvailabilityData:
 * sellable units across active branches, with reservations, held and expired
 * lots already subtracted) instead of raw inventory rows:
 * - a variant is out of stock only when it tracks stock and its total is 0;
 * - a product is out of stock when every variant is;
 * - untracked (unlimited) variants and variants missing from the map never
 *   count as out of stock.
 */
import { describe, expect, it } from 'vitest'

import type { ProductListItem } from '@/features/products/types'
import type { StorefrontAvailabilityMap } from '@/features/storefront/types/storefront-availability.types'
import { computeIsOutOfStock, computeIsVariantOutOfStock, mapProductToStorefront } from '@/features/storefront/utils/mapping'


function makeProduct(overrides: Partial<ProductListItem> = {}): ProductListItem {
  return {
    id: 'product-1',
    name: 'Test product',
    description: null,
    slug: 'test-product',
    brand: null,
    status: 'ACTIVE',
    isDigital: false,
    isFeatured: false,
    isNew: false,
    isOnSale: false,
    allowPromotions: true,
    trackInventory: true,
    tracksExpiry: false,
    expiryAlertDaysOverride: null,
    seoTitle: null,
    seoDescription: null,
    urlSlug: null,
    ogImageUrl: null,
    storeId: 'store-1',
    createdAt: new Date(),
    updatedAt: new Date(),
    images: [],
    variants: [],
    hasActiveCampaign: false,
    ...overrides,
  } as unknown as ProductListItem
}

type Variant = ProductListItem['variants'][number]

function makeVariant(overrides: Partial<Variant> = {}): Variant {
  return {
    id: 'variant-1',
    sku: 'SKU-1',
    price: 10,
    promotionalPrice: null,
    cost: null,
    barcode: null,
    productId: 'product-1',
    weight: null,
    weightUnit: null,
    width: null,
    widthUnit: null,
    height: null,
    heightUnit: null,
    depth: null,
    depthUnit: null,
    downloadUrl: null,
    fileName: null,
    fileType: null,
    fileSize: null,
    expirationDate: null,
    downloadLimit: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    totalStock: 0,
    trackInventory: true,
    inventory: [],
    ...overrides,
  } as unknown as Variant
}

const OUT = { tracked: true, total: 0, maxPerOrder: 0, lowStockThreshold: 0 } as const
const IN = { tracked: true, total: 3, maxPerOrder: 2, lowStockThreshold: 5 } as const

describe('computeIsOutOfStock', () => {
  it('is false when the product does not track stock (every variant unlimited)', () => {
    const product = makeProduct({ trackInventory: false, variants: [makeVariant({ id: 'v1' })] })
    const availability: StorefrontAvailabilityMap = { v1: { tracked: false } }

    expect(computeIsOutOfStock(product, availability)).toBe(false)
  })

  it('is true when every variant has nothing sellable online', () => {
    const product = makeProduct({ variants: [makeVariant({ id: 'v1' }), makeVariant({ id: 'v2' })] })

    expect(computeIsOutOfStock(product, { v1: OUT, v2: OUT })).toBe(true)
  })

  it('is false when at least one variant has sellable units', () => {
    const product = makeProduct({ variants: [makeVariant({ id: 'v1' }), makeVariant({ id: 'v2' })] })

    expect(computeIsOutOfStock(product, { v1: OUT, v2: IN })).toBe(false)
  })

  it('is false when one variant is unlimited ("Stock ilimitado"), even if the rest are out', () => {
    const product = makeProduct({ variants: [makeVariant({ id: 'v1' }), makeVariant({ id: 'v2' })] })

    expect(computeIsOutOfStock(product, { v1: OUT, v2: { tracked: false } })).toBe(false)
  })

  it('does not call a variant missing from the map out of stock', () => {
    const product = makeProduct({ variants: [makeVariant({ id: 'v1' })] })

    expect(computeIsOutOfStock(product, {})).toBe(false)
  })

  it('is false when a product has no variants at all', () => {
    expect(computeIsOutOfStock(makeProduct({ variants: [] }), {})).toBe(false)
  })
})

describe('computeIsVariantOutOfStock', () => {
  it('reads only its own variant', () => {
    const availability: StorefrontAvailabilityMap = { v1: OUT, v2: IN }

    expect(computeIsVariantOutOfStock('v1', availability)).toBe(true)
    expect(computeIsVariantOutOfStock('v2', availability)).toBe(false)
  })
})

describe('variants that opted out of inventory tracking ("Stock ilimitado")', () => {
  it('keeps the product available when any of its variants does not track inventory', () => {
    const product = makeProduct({
      trackInventory: true,
      variants: [
        makeVariant({ id: 'tracked', inventory: [{ branchName: 'Main', quantity: 0, branchDeletedAt: null }] }),
        makeVariant({ id: 'unlimited', trackInventory: false, inventory: [] }),
      ],
    })

    expect(computeIsOutOfStock(product)).toBe(false)
  })

  it('never marks an unlimited variant as out of stock, while its tracked sibling can be', () => {
    const tracked = makeVariant({ id: 'tracked', inventory: [{ branchName: 'Main', quantity: 0, branchDeletedAt: null }] })
    const unlimited = makeVariant({ id: 'unlimited', trackInventory: false, inventory: [] })
    const product = makeProduct({ trackInventory: true, variants: [tracked, unlimited] })

    expect(computeIsVariantOutOfStock(product, tracked)).toBe(true)
    expect(computeIsVariantOutOfStock(product, unlimited)).toBe(false)
  })
})

describe('mapProductToStorefront', () => {
  it('leaves the stock badges off — withSellableStock fills them', () => {
    const product = makeProduct({
      variants: [makeVariant({ inventory: [{ branchName: 'Main', quantity: 0, branchDeletedAt: null }] } as Partial<Variant>)],
    })

    const mapped = mapProductToStorefront(product)

    expect(mapped.isOutOfStock).toBe(false)
    expect(mapped.variants[0].isOutOfStock).toBe(false)
  })
})
