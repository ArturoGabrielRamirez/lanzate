/**
 * mapImportColumns / import-sku (R-17)
 *
 * Header detection in Spanish and English and the SKUs the importer writes when the file has none.
 */
import { describe, expect, it } from 'bun:test'

import { buildSkuPrefix, createImportSkuGenerator, sanitizeImportSku } from '@/features/product-import/utils/import-sku'
import { mapImportColumns, normalizeImportHeader } from '@/features/product-import/utils/map-import-columns'

describe('normalizeImportHeader', () => {
  it('lowercases, strips accents and collapses punctuation', () => {
    expect(normalizeImportHeader('  Código de   Barras ')).toBe('codigo de barras')
    expect(normalizeImportHeader('Opción 1')).toBe('opcion 1')
    expect(normalizeImportHeader('Peso (kg)')).toBe('peso kg')
  })
})

describe('mapImportColumns', () => {
  it('maps Spanish headers', () => {
    const { fields, missing } = mapImportColumns(['Nombre', 'Precio', 'Costo', 'SKU', 'Código de barras', 'Stock', 'Marca', 'Descripción'])
    expect(fields).toEqual(['name', 'price', 'cost', 'sku', 'barcode', 'stock', 'brand', 'description'])
    expect(missing).toEqual([])
  })

  it('maps English headers', () => {
    expect(mapImportColumns(['Name', 'Price', 'Quantity']).fields).toEqual(['name', 'price', 'stock'])
  })

  it('maps option columns, including Tienda Nube wording', () => {
    const { fields } = mapImportColumns(['Opción 1', 'Valor 1', 'Nombre de propiedad 2', 'Valor de propiedad 2'])
    expect(fields).toEqual(['optionName1', 'optionValue1', 'optionName2', 'optionValue2'])
  })

  it('ignores unknown columns and repeated meanings', () => {
    const { fields } = mapImportColumns(['Nombre', 'Foto', 'Precio', 'Precio de venta'])
    expect(fields).toEqual(['name', null, 'price', null])
  })

  it('reports the required fields that no column maps to', () => {
    expect(mapImportColumns(['Marca', 'Stock']).missing).toEqual(['name', 'price'])
    expect(mapImportColumns(['Nombre', 'Stock']).missing).toEqual(['price'])
  })
})

describe('sanitizeImportSku', () => {
  it('uppercases and fits the store format', () => {
    expect(sanitizeImportSku('abc_123')).toBe('ABC-123')
    expect(sanitizeImportSku(' Rémera azul ')).toBe('REMERA-AZUL')
  })

  it('returns an empty string when nothing usable is left', () => {
    expect(sanitizeImportSku('***')).toBe('')
  })

  it('caps the length at 50 without a trailing hyphen', () => {
    const sku = sanitizeImportSku(`${'A'.repeat(49)}-B`)
    expect(sku.length).toBeLessThanOrEqual(50)
    expect(sku.endsWith('-')).toBe(false)
  })
})

describe('buildSkuPrefix', () => {
  it('uses the initials of up to three words', () => {
    expect(buildSkuPrefix('Remera Azul Grande Edición')).toBe('RAG')
    expect(buildSkuPrefix('Remera Azul')).toBe('RA')
  })

  it('uses the first three letters of a single word', () => {
    expect(buildSkuPrefix('Zapatilla')).toBe('ZAP')
  })

  it('falls back when the name has no letters or digits', () => {
    expect(buildSkuPrefix('!!!')).toBe('PRD')
  })
})

describe('createImportSkuGenerator', () => {
  it('numbers SKUs per prefix', () => {
    const generate = createImportSkuGenerator(new Set())
    expect(generate('Remera Azul')).toBe('RA-001')
    expect(generate('Remera Roja')).toBe('RR-001')
    expect(generate('Rueda Alta')).toBe('RA-002')
  })

  it('skips SKUs that are already taken', () => {
    const taken = new Set(['ZAP-001', 'ZAP-002'])
    const generate = createImportSkuGenerator(taken)
    expect(generate('Zapatilla')).toBe('ZAP-003')
    expect(taken.has('ZAP-003')).toBe(true)
  })
})
