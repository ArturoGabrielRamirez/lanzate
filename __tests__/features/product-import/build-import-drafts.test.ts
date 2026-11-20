/**
 * buildImportDrafts / parseProductImport (R-17)
 *
 * From file text to products: grouping of variants, generated SKUs, slugs, row errors and warnings.
 * Line numbers in issues count the header as line 1.
 */
import { describe, expect, it } from 'bun:test'

import type { ImportColumnFields } from '@/features/product-import/types/product-import.types'
import { buildImportDrafts } from '@/features/product-import/utils/build-import-drafts'
import { parseProductImport } from '@/features/product-import/utils/parse-product-import'


const SIMPLE_FIELDS: ImportColumnFields = ['name', 'price', 'sku', 'stock']

describe('buildImportDrafts: simple products', () => {
  it('creates one product with one variant per row', () => {
    const result = buildImportDrafts([['Gorra', '1500', 'GOR-1', '10'], ['Taza', '800,50', 'TAZ-1', '']], SIMPLE_FIELDS)
    expect(result.errors).toEqual([])
    expect(result.products).toHaveLength(2)
    expect(result.products[0]).toMatchObject({ name: 'Gorra', slug: 'gorra', optionNames: [] })
    expect(result.products[0].variants[0]).toMatchObject({ sku: 'GOR-1', price: 1500, stock: 10, skuGenerated: false })
    expect(result.products[1].variants[0]).toMatchObject({ price: 800.5, stock: 0 })
    expect(result.importableRows).toBe(2)
  })

  it('generates the SKU when it is empty and avoids typed SKUs that come later in the file', () => {
    const result = buildImportDrafts([['Zapatilla', '100', '', ''], ['Zapatilla Pro', '200', 'ZP-001', '']], SIMPLE_FIELDS)
    expect(result.products[0].variants[0]).toMatchObject({ sku: 'ZAP-001', skuGenerated: true })
    expect(result.products[1].variants[0].sku).toBe('ZP-001')
  })

  it('adjusts a typed SKU to the store format and warns', () => {
    const result = buildImportDrafts([['Gorra', '10', 'gor_azul', '']], SIMPLE_FIELDS)
    expect(result.products[0].variants[0].sku).toBe('GOR-AZUL')
    expect(result.warnings).toEqual([{ rowNumber: 2, code: 'SKU_ADJUSTED', field: 'sku' }])
  })

  it('reads the optional fields', () => {
    const fields: ImportColumnFields = ['name', 'price', 'description', 'brand', 'cost', 'barcode', 'weight', 'width', 'height', 'depth']
    const result = buildImportDrafts([['Gorra', '10', 'Linda', 'Acme', '4', '7790001', '0,2', '20', '10', '25']], fields)
    expect(result.products[0]).toMatchObject({ description: 'Linda', brand: 'Acme' })
    expect(result.products[0].variants[0]).toMatchObject({ cost: 4, barcode: '7790001', weight: 0.2, width: 20, height: 10, depth: 25 })
  })

  it('reads a cost of 0 as no cost', () => {
    const result = buildImportDrafts([['Gorra', '10', '0'], ['Taza', '10', '']], ['name', 'price', 'cost'])
    expect(result.products.map((product) => product.variants[0].cost)).toEqual([null, null])
  })

  it('suffixes repeated slugs and avoids the store slugs', () => {
    const result = buildImportDrafts([['Gorra', '10', 'A', ''], ['Gorra', '10', 'B', ''], ['Taza', '10', 'C', '']], SIMPLE_FIELDS, {
      existingSlugs: ['taza'],
    })
    expect(result.products.map((product) => product.slug)).toEqual(['gorra', 'gorra-2', 'taza-2'])
  })

  it('warns about a repeated name in the file and about a name the store already has', () => {
    const result = buildImportDrafts([['Gorra', '10', 'A', ''], ['gorra', '10', 'B', ''], ['Taza', '10', 'C', '']], SIMPLE_FIELDS, {
      existingNames: ['TAZA'],
    })
    expect(result.warnings.map((warning) => [warning.rowNumber, warning.code])).toEqual([
      [3, 'DUPLICATE_NAME_IN_FILE'],
      [4, 'NAME_EXISTS'],
    ])
    expect(result.products).toHaveLength(3)
  })
})

describe('buildImportDrafts: variants', () => {
  const fields: ImportColumnFields = ['name', 'price', 'sku', 'optionName1', 'optionValue1', 'optionName2', 'optionValue2']

  it('groups rows with the same name into one product', () => {
    const result = buildImportDrafts(
      [
        ['Remera', '100', 'R-AZ-S', 'Color', 'Azul', 'Talle', 'S'],
        ['Remera', '100', 'R-AZ-M', 'Color', 'Azul', 'Talle', 'M'],
        ['remera', '110', '', 'Color', 'Rojo', 'Talle', 'S'],
      ],
      fields
    )
    expect(result.errors).toEqual([])
    expect(result.products).toHaveLength(1)
    expect(result.products[0].optionNames).toEqual(['Color', 'Talle'])
    expect(result.products[0].variants.map((variant) => variant.optionValues)).toEqual([
      ['Azul', 'S'],
      ['Azul', 'M'],
      ['Rojo', 'S'],
    ])
    expect(result.products[0].variants[2]).toMatchObject({ sku: 'REM-001', skuGenerated: true, price: 110 })
  })

  it('attaches rows with an empty name to the previous product (Tienda Nube style)', () => {
    const result = buildImportDrafts(
      [
        ['Remera', '100', 'A', 'Color', 'Azul', '', ''],
        ['', '100', 'B', '', 'Rojo', '', ''],
        ['Gorra', '50', 'C', '', '', '', ''],
      ],
      fields
    )
    expect(result.errors).toEqual([])
    expect(result.products).toHaveLength(2)
    expect(result.products[0].variants.map((variant) => variant.optionValues)).toEqual([['Azul'], ['Rojo']])
    expect(result.products[1].optionNames).toEqual([])
  })

  it('compacts option positions when the first one is empty', () => {
    const result = buildImportDrafts([['Remera', '100', 'A', '', '', 'Talle', 'M']], fields)
    expect(result.products[0].optionNames).toEqual(['Talle'])
    expect(result.products[0].variants[0].optionValues).toEqual(['M'])
  })

  it('drops a variant that repeats a combination', () => {
    const result = buildImportDrafts(
      [
        ['Remera', '100', 'A', 'Color', 'Azul', '', ''],
        ['Remera', '100', 'B', 'Color', 'AZUL', '', ''],
      ],
      fields
    )
    expect(result.errors).toEqual([{ rowNumber: 3, code: 'DUPLICATE_VARIANT' }])
    expect(result.products[0].variants).toHaveLength(1)
  })

  it('reports a variant missing a value the product uses, and a value with no option name', () => {
    const result = buildImportDrafts(
      [
        ['Remera', '100', 'A', 'Color', 'Azul', 'Talle', 'S'],
        ['Remera', '100', 'B', 'Color', 'Rojo', '', ''],
        ['Remera', '100', 'C', 'Color', 'Verde', 'Talle', 'S'],
        ['Camisa', '100', 'D', '', 'Azul', '', ''],
      ],
      fields
    )
    expect(result.errors).toEqual([
      { rowNumber: 3, code: 'OPTION_VALUE_MISSING', field: 'optionValue2' },
      { rowNumber: 5, code: 'OPTION_NAME_MISSING', field: 'optionName1' },
    ])
    expect(result.products).toHaveLength(1)
    expect(result.products[0].variants.map((variant) => variant.sku)).toEqual(['A', 'C'])
  })
})

describe('buildImportDrafts: row errors', () => {
  it('drops invalid rows and keeps the rest', () => {
    const result = buildImportDrafts(
      [
        ['Gorra', 'gratis', 'A', ''],
        ['Taza', '', 'B', ''],
        ['Vaso', '0', 'C', ''],
        ['Plato', '10', 'D', '1,5'],
        ['Jarra', '10', 'E', '-2'],
        ['', '10', 'F', ''],
        ['Ok', '10', 'G', '3'],
      ],
      SIMPLE_FIELDS
    )
    expect(result.errors).toEqual([
      { rowNumber: 2, code: 'FIELD_INVALID', field: 'price' },
      { rowNumber: 3, code: 'FIELD_REQUIRED', field: 'price' },
      { rowNumber: 4, code: 'FIELD_INVALID', field: 'price' },
      { rowNumber: 5, code: 'FIELD_INVALID', field: 'stock' },
      { rowNumber: 6, code: 'FIELD_INVALID', field: 'stock' },
      { rowNumber: 7, code: 'NAME_REQUIRED', field: 'name' },
    ])
    expect(result.products.map((product) => product.name)).toEqual(['Ok'])
    expect(result.importableRows).toBe(1)
    expect(result.totalRows).toBe(7)
  })

  it('rejects a price above the limit and text that is too long', () => {
    const fields: ImportColumnFields = ['name', 'price', 'brand']
    const result = buildImportDrafts([['A', '1000000', ''], ['B'.repeat(201), '10', ''], ['C', '10', 'x'.repeat(101)]], fields)
    expect(result.errors).toEqual([
      { rowNumber: 2, code: 'FIELD_INVALID', field: 'price' },
      { rowNumber: 3, code: 'FIELD_TOO_LONG', field: 'name' },
      { rowNumber: 4, code: 'FIELD_TOO_LONG', field: 'brand' },
    ])
    expect(result.products).toEqual([])
  })

  it('skips SKUs the store already has and SKUs repeated in the file', () => {
    const result = buildImportDrafts([['A', '10', 'dup', ''], ['B', '10', 'DUP', ''], ['C', '10', 'old', '']], SIMPLE_FIELDS, {
      existingSkus: ['OLD'],
    })
    expect(result.errors).toEqual([
      { rowNumber: 3, code: 'SKU_DUPLICATED_IN_FILE', field: 'sku' },
      { rowNumber: 4, code: 'SKU_EXISTS', field: 'sku' },
    ])
    expect(result.products.map((product) => product.name)).toEqual(['A'])
  })

  it('does not hand a generated SKU to a store SKU', () => {
    const result = buildImportDrafts([['Zapatilla', '10', '', '']], SIMPLE_FIELDS, { existingSkus: ['ZAP-001'] })
    expect(result.products[0].variants[0].sku).toBe('ZAP-002')
  })
})

describe('parseProductImport', () => {
  it('imports a semicolon file with Argentine numbers', () => {
    const text = 'Nombre;Precio;Stock;SKU\nGorra;1.500,50;10;\nTaza;800;;'
    const result = parseProductImport(text)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.delimiter).toBe(';')
    expect(result.products.map((product) => product.variants[0].price)).toEqual([1500.5, 800])
    expect(result.products[0].variants[0].sku).toBe('GOR-001')
  })

  it('says the file is empty when there are no data rows', () => {
    expect(parseProductImport('Nombre,Precio')).toEqual({ ok: false, reason: 'EMPTY_FILE' })
    expect(parseProductImport('')).toEqual({ ok: false, reason: 'EMPTY_FILE' })
  })

  it('reports missing required columns with what the UI needs to map them by hand', () => {
    const result = parseProductImport('Titulo,Valor\nGorra,10')
    expect(result).toMatchObject({ ok: false, reason: 'MISSING_COLUMNS', missing: ['price'], headers: ['Titulo', 'Valor'] })
  })

  it('accepts a mapping chosen by the user', () => {
    const result = parseProductImport('Titulo,Valor\nGorra,10', { fields: ['name', 'price'] })
    expect(result.ok && result.products[0].variants[0].price).toBe(10)
  })

  it('refuses files over 5000 rows', () => {
    const rows = Array.from({ length: 5001 }, (_, i) => `P${i},10`)
    const result = parseProductImport(`Nombre,Precio\n${rows.join('\n')}`)
    expect(result).toEqual({ ok: false, reason: 'TOO_MANY_ROWS', rows: 5001 })
  })

  it('accepts exactly 5000 rows', () => {
    const rows = Array.from({ length: 5000 }, (_, i) => `P${i},10`)
    const result = parseProductImport(`Nombre,Precio\n${rows.join('\n')}`)
    expect(result.ok && result.products.length).toBe(5000)
  })
})
