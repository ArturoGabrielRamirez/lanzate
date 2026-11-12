/**
 * encodeWindows1252 (R-17/R-64)
 *
 * The CSV the screen downloads (template and report) is saved as Windows-1252 so Excel in Spanish shows the
 * accents right; the importer reads it back through decodeImportFile.
 */
import { describe, expect, it } from 'bun:test'

import { buildImportTemplateCsv } from '@/features/product-import/utils/build-import-template-csv'
import { decodeImportFile } from '@/features/product-import/utils/decode-import-file'
import { encodeWindows1252 } from '@/features/product-import/utils/encode-windows-1252'
import { parseProductImport } from '@/features/product-import/utils/parse-product-import'

describe('encodeWindows1252', () => {
  it('writes ASCII as is and Spanish accents as their single Windows-1252 byte', () => {
    expect(Array.from(encodeWindows1252('Descripción'))).toEqual([0x44, 0x65, 0x73, 0x63, 0x72, 0x69, 0x70, 0x63, 0x69, 0xf3, 0x6e])
    expect(Array.from(encodeWindows1252('áéíóúñÑ¿¡'))).toEqual([0xe1, 0xe9, 0xed, 0xf3, 0xfa, 0xf1, 0xd1, 0xbf, 0xa1])
  })

  it('writes the characters Windows-1252 has apart from Latin-1', () => {
    expect(Array.from(encodeWindows1252('€“”–'))).toEqual([0x80, 0x93, 0x94, 0x96])
  })

  it('turns a character it does not have into "?"', () => {
    expect(Array.from(encodeWindows1252('a😀b漢'))).toEqual([0x61, 0x3f, 0x62, 0x3f])
  })

  it('round-trips through the importer: the same text comes back with its accents', () => {
    const text = 'Camión; Ñandú: “nuevo” – 5 €\r\n'
    expect(decodeImportFile(encodeWindows1252(text).buffer as ArrayBuffer)).toBe(text)
  })

  it('makes a template the importer reads back without a problem, accents included', () => {
    const bytes = encodeWindows1252(buildImportTemplateCsv())
    expect(Array.from(bytes.slice(0, 5))).toEqual([0x73, 0x65, 0x70, 0x3d, 0x3b]) // "sep=;", no BOM before it

    const result = parseProductImport(decodeImportFile(bytes.buffer as ArrayBuffer))
    if (!result.ok) throw new Error('the template should be importable')
    expect(result.errors).toEqual([])
    expect(result.products.map((product) => product.name)).toEqual(['Gorra lisa', 'Remera básica'])
    expect(result.products[1].description).toBe('Remera de algodón peinado')
  })
})
