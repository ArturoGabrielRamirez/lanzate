/**
 * Unit tests for computeIsOutOfStock / mapProductToStorefront (Hallazgo 3)
 *
 * Verifies the storefront "Agotado" availability rule:
 * - trackInventory === false → never out of stock.
 * - Otherwise, out of stock only when total quantity across all variants,
 *   counting only branches where branchDeletedAt === null, is 0.
 */
import { describe, expect, it } from 'vitest'

import type { ProductListItem } from '@/features/products/types'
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

describe('computeIsOutOfStock', () => {
  it('returns false when trackInventory is false, regardless of stock', () => {
    const product = makeProduct({
      trackInventory: false,
      variants: [
        makeVariant({ inventory: [{ branchName: 'Main', quantity: 0, branchDeletedAt: null }] }),
      ],
    })

    expect(computeIsOutOfStock(product)).toBe(false)
  })

  it('returns true when all active branches have zero quantity', () => {
    const product = makeProduct({
      trackInventory: true,
      variants: [
        makeVariant({
          inventory: [
            { branchName: 'Main', quantity: 0, branchDeletedAt: null },
            { branchName: 'Secondary', quantity: 0, branchDeletedAt: null },
          ],
        }),
      ],
    })

    expect(computeIsOutOfStock(product)).toBe(true)
  })

  it('returns false when at least one active branch has stock', () => {
    const product = makeProduct({
      trackInventory: true,
      variants: [
        makeVariant({
          inventory: [
            { branchName: 'Main', quantity: 0, branchDeletedAt: null },
            { branchName: 'Secondary', quantity: 5, branchDeletedAt: null },
          ],
        }),
      ],
    })

    expect(computeIsOutOfStock(product)).toBe(false)
  })

  it('ignores stock in archived (soft-deleted) branches', () => {
    const archivedDate = new Date('2025-01-01')
    const product = makeProduct({
      trackInventory: true,
      variants: [
        makeVariant({
          inventory: [
            { branchName: 'Archived branch', quantity: 50, branchDeletedAt: archivedDate },
            { branchName: 'Active branch', quantity: 0, branchDeletedAt: null },
          ],
        }),
      ],
    })

    // Only the archived branch has stock — product must still read as out of stock.
    expect(computeIsOutOfStock(product)).toBe(true)
  })

  it('returns false when a product has no variants at all', () => {
    const product = makeProduct({ trackInventory: true, variants: [] })

    expect(computeIsOutOfStock(product)).toBe(false)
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
  it('surfaces isOutOfStock on the mapped StorefrontProduct', () => {
    const product = makeProduct({
      trackInventory: true,
      variants: [
        makeVariant({
          inventory: [{ branchName: 'Main', quantity: 0, branchDeletedAt: null }],
        }),
      ],
    })

    const mapped = mapProductToStorefront(product)

    expect(mapped.isOutOfStock).toBe(true)
  })
})
