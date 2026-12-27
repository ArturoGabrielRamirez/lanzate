/**
 * Sale Event Targets — Pure Rules (point 10)
 *
 * A "specific products" campaign can target whole products (every variant,
 * including variants created later) or picked variants (only those):
 * - buildSaleEventTargets turns the form selection into what is saved:
 *   "all variants" or every variant ticked → whole product; otherwise the
 *   ticked variants; "pick variants" with none ticked is reported as invalid.
 * - describeSaleEventTargets is the text the campaign list, detail and flyer show.
 * - The schema requires at least one product or variant for specific products.
 */

import { describe, expect, it } from 'bun:test'

import { createSaleEventSchema, editSaleEventSchema } from '@/features/sale-events/schemas'
import { buildSaleEventTargets } from '@/features/sale-events/utils/build-sale-event-targets'
import { describeSaleEventTargets } from '@/features/sale-events/utils/describe-sale-event-targets'

const ALL_REMERA = ['rojo-m', 'rojo-l', 'azul-m', 'azul-l']

describe('buildSaleEventTargets', () => {
  it('saves "all variants" as the whole product', () => {
    expect(
      buildSaleEventTargets([{ productId: 'remera', mode: 'all', selectedVariantIds: [], allVariantIds: ALL_REMERA }]),
    ).toEqual({ productIds: ['remera'], variantIds: [], productsWithoutVariants: [] })
  })

  it('saves picked variants as variants', () => {
    expect(
      buildSaleEventTargets([
        { productId: 'remera', mode: 'some', selectedVariantIds: ['rojo-m', 'rojo-l'], allVariantIds: ALL_REMERA },
      ]),
    ).toEqual({ productIds: [], variantIds: ['rojo-m', 'rojo-l'], productsWithoutVariants: [] })
  })

  it('saves every variant ticked as the whole product (so new variants join too)', () => {
    expect(
      buildSaleEventTargets([{ productId: 'remera', mode: 'some', selectedVariantIds: [...ALL_REMERA], allVariantIds: ALL_REMERA }]),
    ).toEqual({ productIds: ['remera'], variantIds: [], productsWithoutVariants: [] })
  })

  it('reports "pick variants" with none ticked', () => {
    expect(
      buildSaleEventTargets([{ productId: 'remera', mode: 'some', selectedVariantIds: [], allVariantIds: ALL_REMERA }]),
    ).toEqual({ productIds: [], variantIds: [], productsWithoutVariants: ['remera'] })
  })

  it('ignores ticked ids that are not variants of the product', () => {
    expect(
      buildSaleEventTargets([
        { productId: 'remera', mode: 'some', selectedVariantIds: ['rojo-m', 'stale-id'], allVariantIds: ALL_REMERA },
      ]),
    ).toEqual({ productIds: [], variantIds: ['rojo-m'], productsWithoutVariants: [] })
  })

  it('mixes whole products and picked variants of different products', () => {
    expect(
      buildSaleEventTargets([
        { productId: 'taza', mode: 'all', selectedVariantIds: [], allVariantIds: ['taza-1'] },
        { productId: 'remera', mode: 'some', selectedVariantIds: ['azul-l'], allVariantIds: ALL_REMERA },
      ]),
    ).toEqual({ productIds: ['taza'], variantIds: ['azul-l'], productsWithoutVariants: [] })
  })
})

describe('describeSaleEventTargets', () => {
  it('lists whole products by name and picked variants under their product', () => {
    expect(
      describeSaleEventTargets({
        products: [{ id: 'taza', name: 'Taza' }],
        variants: [
          { productId: 'remera', productName: 'Remera', label: 'Rojo / M' },
          { productId: 'buzo', productName: 'Buzo', label: 'Negro' },
          { productId: 'remera', productName: 'Remera', label: 'Rojo / L' },
        ],
      }),
    ).toEqual(['Taza', 'Remera · Rojo / M, Rojo / L', 'Buzo · Negro'])
  })

  it('returns an empty list when nothing is targeted', () => {
    expect(describeSaleEventTargets({ products: [], variants: [] })).toEqual([])
  })
})

describe('sale event schema — targets', () => {
  const base = {
    name: 'Rojo 20%',
    discountType: 'PERCENTAGE',
    value: 20,
    scope: 'SPECIFIC_PRODUCTS',
    // Calendar dates since D6 ('YYYY-MM-DD'), not Date objects
    startAt: '2026-10-01',
    endAt: null,
  }

  it('rejects specific products without products or variants', async () => {
    await expect(
      createSaleEventSchema.validate({ ...base, productIds: [], variantIds: [] }, { stripUnknown: true }),
    ).rejects.toThrow('Seleccioná al menos un producto o una variante')
  })

  it('accepts specific products with only variants', async () => {
    const result = await createSaleEventSchema.validate(
      { ...base, productIds: [], variantIds: ['rojo-m'] },
      { abortEarly: false, stripUnknown: true },
    )
    expect(result.variantIds).toEqual(['rojo-m'])
  })

  it('keeps variantIds on edit too', async () => {
    const result = await editSaleEventSchema.validate(
      { ...base, productIds: ['taza'], variantIds: ['rojo-m'] },
      { abortEarly: false, stripUnknown: true },
    )
    expect(result.productIds).toEqual(['taza'])
    expect(result.variantIds).toEqual(['rojo-m'])
  })

  it('does not require targets for the whole store', async () => {
    expect(await createSaleEventSchema.isValid({ ...base, scope: 'ALL_STORE' })).toBe(true)
  })
})
