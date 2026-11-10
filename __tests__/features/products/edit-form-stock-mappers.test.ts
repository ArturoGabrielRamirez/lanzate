/**
 * Edit form ↔ stock (sales-full-audit-2026-10-28.md, C5)
 *
 * The edit form used to seed the simple product's stock field with the total
 * of all branches and send it back on every save (collapsing every branch into
 * the main one), and it never carried the variant's id (a changed SKU became a
 * new variant). Now existing stock is display-only and the id travels with it.
 */

import { describe, expect, it } from 'bun:test'

import type { ProductForEdit } from '@/features/products/types/edit-product-form.types'
import { generateVariantCombinations, mergeVariantCombinations } from '@/features/products/utils/generate-variant-combinations'
import { mapFormStateToUpdateInput } from '@/features/products/utils/map-form-state-to-update-input'
import { mapProductToFormState } from '@/features/products/utils/map-product-to-form-state'

function simpleProduct(totalStock: number | null): ProductForEdit {
  return {
    id: 'product-1',
    name: 'Yerba 1kg',
    description: null,
    slug: 'yerba-1kg',
    brand: null,
    status: 'ACTIVE',
    isDigital: false,
    isFeatured: false,
    isNew: false,
    allowPromotions: true,
    trackInventory: true,
    tracksExpiry: false,
    seoTitle: null,
    seoDescription: null,
    urlSlug: null,
    ogImageUrl: null,
    attributes: [],
    images: [],
    digitalProduct: null,
    physicalProduct: null,
    activeBatchQuantitySum: 0,
    variants: [
      {
        id: 'variant-1',
        sku: 'YERBA-1KG',
        price: 4500,
        barcode: '7790001',
        trackInventory: true,
        attributeValues: [],
        totalStock,
      },
    ],
  } as unknown as ProductForEdit
}

describe('mapProductToFormState — simple product stock', () => {
  it('keeps the variant id and shows the saved total without putting it in the editable stock', () => {
    const { simpleVariant } = mapProductToFormState(simpleProduct(8)).variants

    expect(simpleVariant.id).toBe('variant-1')
    expect(simpleVariant.totalStock).toBe(8)
    expect(simpleVariant.stock).toBeNull()
  })

  it('has no simple variant id for a product that has variants', () => {
    const product = simpleProduct(8)
    product.attributes = [
      { id: 'a1', name: 'Tamaño', type: 'TEXT', values: [{ id: 'av1', value: 'Chico' }] },
    ] as unknown as ProductForEdit['attributes']

    const { hasVariants, simpleVariant } = mapProductToFormState(product).variants

    expect(hasVariants).toBe(true)
    expect(simpleVariant.id).toBeUndefined()
  })
})

describe('mapProductToFormState — simple product that the list shows as unlimited', () => {
  it('opens on unlimited when its only variant does not count stock, even if the product flag is on', () => {
    const product = simpleProduct(null)
    ;(product.variants[0] as { trackInventory: boolean }).trackInventory = false

    const state = mapProductToFormState(product)

    expect(state.configurations.trackInventory).toBe(false)
    expect(state.basicInfo.trackInventory).toBe(false)
  })

  it('opens on counted stock when the product and its variant both count it', () => {
    expect(mapProductToFormState(simpleProduct(8)).configurations.trackInventory).toBe(true)
  })

  it('leaves a product with variants on the product flag: each variant carries its own', () => {
    const product = simpleProduct(8)
    product.attributes = [
      { id: 'a1', name: 'Tamaño', type: 'TEXT', values: [{ id: 'av1', value: 'Chico' }] },
    ] as unknown as ProductForEdit['attributes']
    ;(product.variants[0] as { trackInventory: boolean }).trackInventory = false

    expect(mapProductToFormState(product).configurations.trackInventory).toBe(true)
  })
})

describe('mapFormStateToUpdateInput — simple product stock', () => {
  it('sends the variant id and no initial stock for a product that already has stock', () => {
    const state = mapProductToFormState(simpleProduct(8))
    state.variants.simpleVariant.sku = 'YERBA-1KG-NUEVO'

    const [variant] = mapFormStateToUpdateInput(state).variants!

    expect(variant.id).toBe('variant-1')
    expect(variant.sku).toBe('YERBA-1KG-NUEVO')
    expect(variant.initialStock).toBeUndefined()
  })

  it('still sends the initial stock typed for a product with no stock rows yet', () => {
    const state = mapProductToFormState(simpleProduct(null))
    state.variants.simpleVariant.stock = 6

    const [variant] = mapFormStateToUpdateInput(state).variants!

    expect(variant.initialStock).toBe(6)
  })
})

// "Stock ilimitado" lives on each variant, the simple product's hidden one included
// (agent-os/audits/sales-bajo-restock-untracked.md)
describe('"Stock ilimitado" per variant', () => {
  function withFlags(product: ProductForEdit, productTracks: boolean, variantTracks: boolean): ProductForEdit {
    return {
      ...product,
      trackInventory: productTracks,
      variants: product.variants.map((v) => ({ ...v, trackInventory: variantTracks })),
    } as ProductForEdit
  }

  it('a simple product opens unlimited when its variant is', () => {
    const state = mapProductToFormState(withFlags(simpleProduct(null), true, false))
    expect(state.configurations.trackInventory).toBe(false)
  })

  it('a simple product saved before (unlimited on the product) also opens unlimited', () => {
    const state = mapProductToFormState(withFlags(simpleProduct(null), false, true))
    expect(state.configurations.trackInventory).toBe(false)
  })

  it('a product with variants saved before (unlimited on the product) shows every variant unlimited', () => {
    const product = withFlags(simpleProduct(null), false, true)
    product.attributes = [
      { id: 'a1', name: 'Talle', type: 'TEXT', values: [{ id: 'av1', value: 'M' }] },
    ] as unknown as ProductForEdit['attributes']
    product.variants = product.variants.map((v) => ({ ...v, attributeValues: [{ attributeValueId: 'av1' }] })) as unknown as ProductForEdit['variants']

    const { variants } = mapProductToFormState(product).variants
    expect(variants.map((v) => v.trackInventory)).toEqual([false])
  })

  it('saving a simple product on ∞ sends it on the variant and keeps the product tracked', () => {
    const state = mapProductToFormState(simpleProduct(8))
    state.configurations.trackInventory = false

    const input = mapFormStateToUpdateInput(state)
    expect(input.basicInfo?.trackInventory).toBe(true)
    expect(input.variants?.[0].trackInventory).toBe(false)
  })

  it('saving a counted simple product sends both on', () => {
    const input = mapFormStateToUpdateInput(mapProductToFormState(simpleProduct(8)))
    expect(input.basicInfo?.trackInventory).toBe(true)
    expect(input.variants?.[0].trackInventory).toBe(true)
  })

  it('new variant combinations start with the value given, existing ones keep theirs', () => {
    const options = [{ id: 'o1', name: 'Talle', type: 'TEXT' as const, values: [{ id: 'S', value: 'S' }, { id: 'M', value: 'M' }] }]

    const unlimited = generateVariantCombinations(options, false)
    expect(unlimited.map((v) => [v.trackInventory, v.stock])).toEqual([[false, null], [false, null]])
    expect(generateVariantCombinations(options).every((v) => v.trackInventory && v.stock === 0)).toBe(true)

    const kept = { ...unlimited[0], trackInventory: true, stock: 5 }
    const merged = mergeVariantCombinations(
      [{ ...options[0], values: [...options[0].values, { id: 'L', value: 'L' }] }],
      [kept, unlimited[1]],
      false,
    )
    expect(merged.map((v) => v.trackInventory)).toEqual([true, false, false])
  })
})

describe('mapProductToFormState — variants that are not every combination', () => {
  const withAttributes = (variantValueIds: string[][]): ProductForEdit => {
    const product = simpleProduct(8)
    product.attributes = [
      { id: 'a1', name: 'Talle', type: 'TEXT', values: [{ id: 'av-s', value: 'S' }, { id: 'av-m', value: 'M' }] },
    ] as unknown as ProductForEdit['attributes']
    product.variants = variantValueIds.map((ids, index) => ({
      id: `v${index}`,
      sku: `SKU-${index}`,
      price: 100,
      barcode: null,
      trackInventory: true,
      totalStock: 1,
      attributeValues: ids.map((attributeValueId) => ({ attributeValueId })),
    })) as unknown as ProductForEdit['variants']
    return product
  }

  it('starts with nothing left out when the variants are every combination', () => {
    const state = mapProductToFormState(withAttributes([['av-s'], ['av-m']]))

    expect(state.variants.removedCombinations).toEqual([])
  })

  it('leaves out the combinations that the product does not have, so they do not appear on the first edit', () => {
    const state = mapProductToFormState(withAttributes([['av-s']]))

    expect(state.variants.removedCombinations).toEqual(['av-m'])
  })

  it('has nothing left out for a simple product', () => {
    expect(mapProductToFormState(simpleProduct(8)).variants.removedCombinations).toEqual([])
  })
})

describe('mapFormStateToUpdateInput — branch of the first stock load', () => {
  it('sends the branch chosen for the first stock load, and nothing when none was chosen', () => {
    const state = mapProductToFormState(simpleProduct(null))
    expect(mapFormStateToUpdateInput(state).initialStockBranchId).toBeUndefined()

    state.configurations.initialStockBranchId = 'norte'
    expect(mapFormStateToUpdateInput(state).initialStockBranchId).toBe('norte')
  })

  it('does not send the branch for a product with expiry: its stock comes from lotes', () => {
    const state = mapProductToFormState(simpleProduct(null))
    state.configurations.initialStockBranchId = 'norte'
    state.configurations.tracksExpiry = true

    expect(mapFormStateToUpdateInput(state).initialStockBranchId).toBeUndefined()
  })
})
