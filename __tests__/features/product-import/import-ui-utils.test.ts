/**
 * Pure helpers of the import screen (R-17): template, report, file checks, decoding and chunk tally.
 */
import { describe, expect, it } from 'bun:test'

import type { ImportReportLabels } from '@/features/product-import/types/product-import-ui.types'
import type { ImportDraftProduct } from '@/features/product-import/types/product-import.types'
import { buildImportReportCsv } from '@/features/product-import/utils/build-import-report-csv'
import { buildImportTemplateCsv } from '@/features/product-import/utils/build-import-template-csv'
import { chunkArray } from '@/features/product-import/utils/chunk-array'
import { classifyImportFile } from '@/features/product-import/utils/classify-import-file'
import { buildCsvText } from '@/features/product-import/utils/csv-text'
import { decodeImportFile } from '@/features/product-import/utils/decode-import-file'
import { parseProductImport } from '@/features/product-import/utils/parse-product-import'
import { summarizeImportProduct } from '@/features/product-import/utils/summarize-import-product'
import { addChunkOutcomes, emptyImportSummary } from '@/features/product-import/utils/tally-import-outcomes'


describe('buildImportTemplateCsv', () => {
  it('is a file the importer reads back without a single problem', () => {
    const result = parseProductImport(buildImportTemplateCsv())
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.delimiter).toBe(';')
    expect(result.errors).toEqual([])
    expect(result.products.map((product) => product.name)).toEqual(['Gorra lisa', 'Remera básica'])
    expect(result.products[1].optionNames).toEqual(['Color', 'Talle'])
    expect(result.products[1].variants).toHaveLength(3)
    expect(result.products[0].variants[0]).toMatchObject({ price: 4500, cost: 2000, stock: 10, weight: 0.2 })
  })
})

describe('buildCsvText', () => {
  it('starts with the BOM, uses ; and CRLF, and quotes what needs it', () => {
    const text = buildCsvText([['a', 'b;c', 'd"e'], ['1', '2\n3', '']])
    expect(text.charCodeAt(0)).toBe(0xfeff)
    expect(text.slice(1)).toBe('sep=;\r\na;"b;c";"d""e"\r\n1;"2\n3";\r\n')
  })

  it('keeps a cell that looks like a formula as text', () => {
    expect(buildCsvText([['=SUM(A1)', '+1', '@x', '-5']]).slice(1)).toBe("sep=;\r\n'=SUM(A1);'+1;'@x;-5\r\n")
  })
})

describe('buildImportReportCsv', () => {
  const labels: ImportReportLabels = {
    line: 'Línea',
    kind: 'Tipo',
    product: 'Producto',
    detail: 'Detalle',
    kinds: { error: 'Error', warning: 'Aviso', failure: 'No creado' },
  }

  it('lists the rows by line with the localized kind', () => {
    const csv = buildImportReportCsv(
      [
        { line: 9, kind: 'failure', productName: 'Taza', message: 'Límite del plan' },
        { line: 3, kind: 'error', productName: '', message: 'Precio inválido' },
      ],
      labels
    )
    expect(csv.slice(1)).toBe('sep=;\r\nLínea;Tipo;Producto;Detalle\r\n3;Error;;Precio inválido\r\n9;No creado;Taza;Límite del plan\r\n')
  })
})

describe('classifyImportFile', () => {
  it('accepts a CSV of a reasonable size', () => {
    expect(classifyImportFile({ name: 'productos.CSV', size: 1000 })).toBeNull()
    expect(classifyImportFile({ name: 'productos.txt', size: 1000 })).toBeNull()
  })

  it('points Excel files to the CSV export', () => {
    expect(classifyImportFile({ name: 'productos.xlsx', size: 1000 })).toBe('EXCEL_NOT_SUPPORTED')
    expect(classifyImportFile({ name: 'productos.XLS', size: 1000 })).toBe('EXCEL_NOT_SUPPORTED')
  })

  it('refuses other types and files that are too big', () => {
    expect(classifyImportFile({ name: 'foto.png', size: 1000 })).toBe('NOT_A_CSV')
    expect(classifyImportFile({ name: 'productos.csv', size: 9 * 1024 * 1024 })).toBe('TOO_BIG')
  })
})

describe('decodeImportFile', () => {
  it('reads UTF-8', () => {
    expect(decodeImportFile(new TextEncoder().encode('Campera de cuero, ñandú').buffer as ArrayBuffer)).toBe('Campera de cuero, ñandú')
  })

  it('falls back to Windows-1252 when the bytes are not valid UTF-8', () => {
    // "Descripción" saved by Excel in Spanish: the ó is the single byte 0xF3
    const bytes = new Uint8Array([0x44, 0x65, 0x73, 0x63, 0x72, 0x69, 0x70, 0x63, 0x69, 0xf3, 0x6e])
    expect(decodeImportFile(bytes.buffer)).toBe('Descripción')
  })
})

describe('chunkArray', () => {
  it('splits in order and keeps the remainder', () => {
    expect(chunkArray([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
    expect(chunkArray([], 3)).toEqual([])
  })

  it('refuses a chunk size under 1', () => {
    expect(() => chunkArray([1], 0)).toThrow()
  })
})

describe('addChunkOutcomes', () => {
  const draft = (name: string, rowNumber: number): ImportDraftProduct => ({
    name,
    slug: name.toLowerCase(),
    description: null,
    brand: null,
    optionNames: [],
    variants: [
      {
        rowNumber,
        sku: name,
        skuGenerated: false,
        unlimitedStock: false,
        price: 1,
        cost: null,
        barcode: null,
        stock: 0,
        optionValues: [],
        weight: null,
        width: null,
        height: null,
        depth: null,
      },
    ],
  })

  it('adds up created, skipped and failed with the line of each product that was not created', () => {
    const chunk = [draft('A', 2), draft('B', 3), draft('C', 4)]
    const summary = addChunkOutcomes(emptyImportSummary(), chunk, [
      { index: 0, status: 'created', productId: 'p1' },
      { index: 1, status: 'skipped', code: 'SKU_EXISTS' },
      { index: 2, status: 'failed', code: 'INVALID' },
    ])
    expect(summary).toMatchObject({ created: 1, skipped: 1, failed: 1, createdIds: ['p1'] })
    expect(summary.failures).toEqual([
      { productName: 'B', line: 3, code: 'SKU_EXISTS' },
      { productName: 'C', line: 4, code: 'INVALID' },
    ])
  })

  it('does not change the summary it receives and ignores an unknown index', () => {
    const before = emptyImportSummary()
    const after = addChunkOutcomes(before, [draft('A', 2)], [
      { index: 0, status: 'created', productId: 'p1' },
      { index: 5, status: 'created', productId: 'ghost' },
    ])
    expect(before.created).toBe(0)
    expect(after.created).toBe(1)
    expect(after.createdIds).toEqual(['p1'])
  })
})

describe('summarizeImportProduct', () => {
  it('gives the variant count, the price range, the stock and the SKUs the importer generated', () => {
    const result = parseProductImport('Nombre,Precio,SKU,Stock,Opción 1,Valor 1\nRemera,100,A,2,Talle,S\nRemera,150,,3,Talle,M')
    if (!result.ok) throw new Error('fixture should parse')
    expect(summarizeImportProduct(result.products[0])).toEqual({
      variantCount: 2,
      minPrice: 100,
      maxPrice: 150,
      totalStock: 5,
      firstSku: 'A',
      generatedSkuCount: 1,
      unlimitedVariantCount: 0,
    })
  })
})
