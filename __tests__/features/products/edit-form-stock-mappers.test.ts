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

describe('mapFormStateToUpdateInput — simple product stock mode', () => {
  // The save only clears the stock rows of a variant that arrives with `trackInventory: false`.
  // The simple variant used to arrive without the flag, so turning the product to "stock
  // ilimitado" left its rows (and their quantity) behind, and turning it back brought the old
  // number back.
  it('sends the variant as not counted when the product is turned to unlimited stock', () => {
    const state = mapProductToFormState(simpleProduct(8))
    state.configurations.trackInventory = false

    const [variant] = mapFormStateToUpdateInput(state).variants!

    expect(variant.trackInventory).toBe(false)
  })

  it('sends the variant as counted while the product counts its stock', () => {
    const [variant] = mapFormStateToUpdateInput(mapProductToFormState(simpleProduct(8))).variants!

    expect(variant.trackInventory).toBe(true)
  })
})
