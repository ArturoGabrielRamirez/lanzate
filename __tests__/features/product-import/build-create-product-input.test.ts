/**
 * buildCreateProductInput / classifyImportError / importProductsChunkSchema (R-17, server)
 *
 * An imported product has to look to createProductService exactly like one sent by the product form.
 */
import { describe, expect, it } from 'bun:test'
import { ValidationError } from 'yup'

import { importProductsChunkSchema } from '@/features/product-import/schemas/import-products-chunk.schema'
import type { ImportDraftProduct, ImportDraftVariant } from '@/features/product-import/types/product-import.types'
import { buildCreateProductInput } from '@/features/product-import/utils/build-create-product-input'
import { classifyImportError } from '@/features/product-import/utils/classify-import-error'
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages'
import { productBasicInfoSchema, productVariantSchema } from '@/features/products/schemas'


const variant = (overrides: Partial<ImportDraftVariant> = {}): ImportDraftVariant => ({
  rowNumber: 2,
  sku: 'GOR-001',
  skuGenerated: true,
  unlimitedStock: false,
  price: 100,
  cost: null,
  barcode: null,
  stock: 5,
  optionValues: [],
  weight: null,
  width: null,
  height: null,
  depth: null,
  ...overrides,
})

const simple: ImportDraftProduct = {
  name: 'Gorra',
  slug: 'gorra',
  description: null,
  brand: null,
  optionNames: [],
  variants: [variant()],
}

describe('buildCreateProductInput', () => {
  it('builds a simple product as a DRAFT with its stock at the chosen branch', () => {
    const input = buildCreateProductInput(simple, 'store-1', 'branch-2')
    expect(input).toMatchObject({ storeId: 'store-1', initialStockBranchId: 'branch-2' })
    expect(input.basicInfo).toMatchObject({ name: 'Gorra', slug: 'gorra', status: 'DRAFT', trackInventory: true })
    expect(input.attributes).toBeUndefined()
    expect(input.variants).toEqual([{ sku: 'GOR-001', price: 100, initialStock: 5, trackInventory: true }])
  })

  it('sends an unlimited variant with tracking off and no opening stock', () => {
    const draft = { ...simple, variants: [variant({ unlimitedStock: true, stock: 0 })] }
    const input = buildCreateProductInput(draft, 's', 'b')
    expect(input.variants).toEqual([{ sku: 'GOR-001', price: 100, trackInventory: false }])
  })

  it('only sends the optional fields the file had', () => {
    const draft = {
      ...simple,
      description: 'Linda',
      brand: 'Acme',
      variants: [variant({ cost: 40, barcode: '779', weight: 0.2, width: 20, height: 10, depth: 25 })],
    }
    const input = buildCreateProductInput(draft, 's', 'b')
    expect(input.basicInfo).toMatchObject({ description: 'Linda', brand: 'Acme' })
    expect(input.variants?.[0]).toMatchObject({
      cost: 40,
      barcode: '779',
      weight: 0.2,
      weightUnit: 'kg',
      width: 20,
      widthUnit: 'cm',
      height: 10,
      heightUnit: 'cm',
      depth: 25,
      depthUnit: 'cm',
    })
  })

  it('turns options into TEXT attributes and links every variant to its values', () => {
    const draft: ImportDraftProduct = {
      ...simple,
      optionNames: ['Color', 'Talle'],
      variants: [
        variant({ sku: 'A', optionValues: ['Azul', 'S'] }),
        variant({ sku: 'B', optionValues: ['azul', 'M'] }),
        variant({ sku: 'C', optionValues: ['Rojo', 'S'] }),
      ],
    }
    const input = buildCreateProductInput(draft, 's', 'b')
    const [color, size] = input.attributes ?? []
    expect(color).toMatchObject({ name: 'Color', type: 'TEXT' })
    expect(color.values.map((value) => value.value)).toEqual(['Azul', 'Rojo'])
    expect(size.values.map((value) => value.value)).toEqual(['S', 'M'])

    const [azul, rojo] = color.values.map((value) => value.id)
    const [s, m] = size.values.map((value) => value.id)
    expect(input.variants?.map((v) => v.attributeValueIds)).toEqual([[azul, s], [azul, m], [rojo, s]])
  })

  it('produces input the product form schemas accept', async () => {
    const draft: ImportDraftProduct = {
      ...simple,
      description: 'Linda',
      optionNames: ['Color'],
      variants: [variant({ optionValues: ['Azul'], weight: 1 })],
    }
    const input = buildCreateProductInput(draft, 's', 'b')
    await productBasicInfoSchema.validate(input.basicInfo, { abortEarly: false })
    for (const v of input.variants ?? []) await productVariantSchema.validate(v, { abortEarly: false })
  })

  it('produces a simple product the variant schema accepts (no attribute values)', async () => {
    const input = buildCreateProductInput(simple, 's', 'b')
    await productVariantSchema.validate(input.variants?.[0], { abortEarly: false })
  })
})

describe('classifyImportError', () => {
  it('recognizes the plan and attribute limits', () => {
    expect(classifyImportError(new Error(PRODUCT_ERROR_MESSAGES.PRODUCT_LIMIT_FREE))).toBe('PLAN_LIMIT')
    expect(classifyImportError(new Error(PRODUCT_ERROR_MESSAGES.PRODUCT_LIMIT_PRO))).toBe('PLAN_LIMIT')
    expect(classifyImportError(new Error(PRODUCT_ERROR_MESSAGES.PRODUCT_LIMIT_EXCEEDED))).toBe('PLAN_LIMIT')
    expect(classifyImportError(new Error(PRODUCT_ERROR_MESSAGES.ATTRIBUTE_LIMIT_FREE))).toBe('ATTRIBUTE_LIMIT')
  })

  it('recognizes a closed or foreign branch and validation errors', () => {
    expect(classifyImportError(new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND))).toBe('BRANCH_NOT_FOUND')
    expect(classifyImportError(new ValidationError('bad'))).toBe('INVALID')
  })

  it('reports anything else as FAILED', () => {
    expect(classifyImportError(new Error('boom'))).toBe('FAILED')
    expect(classifyImportError('boom')).toBe('FAILED')
  })
})

describe('importProductsChunkSchema', () => {
  const chunk = (products: unknown[] = [simple]) => ({ storeId: 's', stockBranchId: 'b', products })

  it('accepts a well-formed chunk', async () => {
    await importProductsChunkSchema.validate(chunk(), { abortEarly: false })
  })

  it('rejects an empty chunk and one over 50 products', async () => {
    await expect(importProductsChunkSchema.validate(chunk([]))).rejects.toThrow()
    await expect(importProductsChunkSchema.validate(chunk(Array.from({ length: 51 }, () => simple)))).rejects.toThrow()
  })

  it('rejects a missing branch', async () => {
    await expect(importProductsChunkSchema.validate({ storeId: 's', stockBranchId: '', products: [simple] })).rejects.toThrow()
  })

  it('rejects a product with no variants, with more than 3 options, or with values that do not match the options', async () => {
    await expect(importProductsChunkSchema.validate(chunk([{ ...simple, variants: [] }]))).rejects.toThrow()
    await expect(importProductsChunkSchema.validate(chunk([{ ...simple, optionNames: ['a', 'b', 'c', 'd'] }]))).rejects.toThrow()
    await expect(
      importProductsChunkSchema.validate(chunk([{ ...simple, optionNames: ['Color'], variants: [variant({ optionValues: [] })] }]))
    ).rejects.toThrow()
  })

  it('rejects negative or fractional stock', async () => {
    await expect(importProductsChunkSchema.validate(chunk([{ ...simple, variants: [variant({ stock: -1 })] }]))).rejects.toThrow()
    await expect(importProductsChunkSchema.validate(chunk([{ ...simple, variants: [variant({ stock: 1.5 })] }]))).rejects.toThrow()
  })
})
