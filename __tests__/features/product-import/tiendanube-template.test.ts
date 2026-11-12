/**
 * Tienda Nube bulk-upload file (R-64)
 *
 * The fixture is the template Tienda Nube itself gives ("productos.csv"): `;` separated, numbers with a dot,
 * one row per variant, all with the same "Identificador de URL", and the product's data only on the first row.
 */
import { describe, expect, it } from 'bun:test'

import type { ImportColumnFields } from '@/features/product-import/types/product-import.types'
import { buildImportDrafts } from '@/features/product-import/utils/build-import-drafts'
import { detectImportPlatform } from '@/features/product-import/utils/detect-import-platform'
import { findIgnoredColumns } from '@/features/product-import/utils/find-ignored-columns'
import { parseProductImport } from '@/features/product-import/utils/parse-product-import'
import { stripHtml } from '@/features/product-import/utils/strip-html'


const TIENDANUBE_FILE = [
  '"Identificador de URL";Nombre;Categorías;"Nombre de propiedad 1";"Valor de propiedad 1";"Nombre de propiedad 2";"Valor de propiedad 2";"Nombre de propiedad 3";"Valor de propiedad 3";Precio;"Precio promocional";"Peso (kg)";"Alto (cm)";"Ancho (cm)";"Profundidad (cm)";Stock;SKU;"Código de barras";"Mostrar en tienda";"Envío sin cargo";Descripción;Tags;"Título para SEO";"Descripción para SEO";Marca;"Producto Físico";"MPN (Número de pieza del fabricante)";Sexo;"Rango de edad";Costo;Visibilidad',
  'pantalon-corto;"Pantalón corto";Pantalones;;;;;;;220.00;200.00;1;2;20;30;;;;SI;NO;"Un artículo ineludible este verano.";;;;;SI;;;;1.21;Visible',
  'camisa-manga-corta;"Camisa manga corta";Camisas;Color;Blanco;Talle;Large;;;450.00;;2;1.5;30;15;;;;SI;NO;"Camisa clásica para el <strong>verano</strong>";;;;brand;NO;;;;2.99;Visible',
  'camisa-manga-corta;;;Color;Negro;Talle;Large;;;450.00;;2;1.5;30;15;;A1234;;;NO;;new;;;;NO;;;;;',
  'camisa-manga-corta;;;Color;Blanco;Talle;Medium;;;450.00;;2;1.5;30;15;;B5678;;;NO;;;;;;NO;;;;3.98;',
].join('\n')

describe('parseProductImport: the Tienda Nube template', () => {
  const result = parseProductImport(TIENDANUBE_FILE)
  if (!result.ok) throw new Error('the template should be importable')

  it('is recognized as a Tienda Nube file and reads without problems', () => {
    expect(result.platform).toBe('tiendanube')
    expect(result.delimiter).toBe(';')
    expect(result.errors).toEqual([])
    expect(result.products.map((product) => [product.name, product.variants.length])).toEqual([
      ['Pantalón corto', 1],
      ['Camisa manga corta', 3],
    ])
  })

  it('uses the URL identifier as the slug', () => {
    expect(result.products.map((product) => product.slug)).toEqual(['pantalon-corto', 'camisa-manga-corta'])
  })

  it('groups the variants by the identifier and reads their options', () => {
    const shirt = result.products[1]
    expect(shirt.optionNames).toEqual(['Color', 'Talle'])
    expect(shirt.variants.map((variant) => variant.optionValues)).toEqual([
      ['Blanco', 'Large'],
      ['Negro', 'Large'],
      ['Blanco', 'Medium'],
    ])
    expect(shirt.variants.map((variant) => variant.sku)).toEqual([expect.stringMatching(/^CMC-\d+$/), 'A1234', 'B5678'])
  })

  it('imports an empty stock as unlimited', () => {
    expect(result.products.flatMap((product) => product.variants).every((variant) => variant.unlimitedStock)).toBe(true)
    expect(result.products[0].variants[0].stock).toBe(0)
  })

  it('reads prices, cost and measures written with a dot', () => {
    expect(result.products[0].variants[0]).toMatchObject({ price: 220, cost: 1.21, weight: 1, height: 2, width: 20, depth: 30 })
    expect(result.products[1].variants[2]).toMatchObject({ price: 450, cost: 3.98, height: 1.5 })
  })

  it('takes the HTML out of the description', () => {
    expect(result.products[1].description).toBe('Camisa clásica para el verano')
  })

  it('lists the columns it leaves out because they have data, with the promotional price apart', () => {
    expect(result.ignoredColumns).toEqual([
      { header: 'Categorías', reason: 'NOT_SUPPORTED' },
      { header: 'Precio promocional', reason: 'PROMOTIONAL_PRICE' },
      { header: 'Mostrar en tienda', reason: 'NOT_SUPPORTED' },
      { header: 'Envío sin cargo', reason: 'NOT_SUPPORTED' },
      { header: 'Tags', reason: 'NOT_SUPPORTED' },
      { header: 'Producto Físico', reason: 'NOT_SUPPORTED' },
      { header: 'Visibilidad', reason: 'NOT_SUPPORTED' },
    ])
  })
})

describe('Tienda Nube stock cell', () => {
  const fields: ImportColumnFields = ['urlId', 'name', 'price', 'stock']

  it('reads "-" as unlimited, a number as that many units and 0 as no units', () => {
    const result = buildImportDrafts([['a', 'A', '10', '-'], ['b', 'B', '10', '5'], ['c', 'C', '10', '0'], ['d', 'D', '10', '']], fields, {
      emptyStockIsUnlimited: true,
    })
    expect(result.products.map((product) => [product.variants[0].unlimitedStock, product.variants[0].stock])).toEqual([
      [true, 0],
      [false, 5],
      [false, 0],
      [true, 0],
    ])
  })

  it('keeps an empty stock as 0 in any other file', () => {
    const generic = parseProductImport('Nombre,Precio,Stock\nGorra,10,\nTaza,10,3')
    if (!generic.ok) throw new Error('should parse')
    expect(generic.platform).toBe('generic')
    expect(generic.products.map((product) => [product.variants[0].unlimitedStock, product.variants[0].stock])).toEqual([
      [false, 0],
      [false, 3],
    ])
  })

  it('treats "-" as an invalid stock in a generic file', () => {
    const generic = parseProductImport('Nombre,Precio,Stock\nGorra,10,-')
    if (!generic.ok) throw new Error('should parse')
    expect(generic.errors).toEqual([{ rowNumber: 2, code: 'FIELD_INVALID', field: 'stock' }])
  })
})

describe('grouping by the URL identifier', () => {
  const fields: ImportColumnFields = ['urlId', 'name', 'price', 'optionName1', 'optionValue1']

  it('joins rows with the same identifier even when their names differ or are empty, and any case', () => {
    const result = buildImportDrafts(
      [['Remera', 'Remera', '10', 'Talle', 'S'], ['REMERA', '', '10', 'Talle', 'M'], ['remera', 'Otro nombre', '10', 'Talle', 'L']],
      fields
    )
    expect(result.errors).toEqual([])
    expect(result.products).toHaveLength(1)
    expect(result.products[0].name).toBe('Remera')
    expect(result.products[0].variants).toHaveLength(3)
  })

  it('keeps two products with the same name apart when their identifiers differ', () => {
    const result = buildImportDrafts([['gorra-a', 'Gorra', '10', '', ''], ['gorra-b', 'Gorra', '10', '', '']], fields)
    expect(result.products.map((product) => product.slug)).toEqual(['gorra-a', 'gorra-b'])
  })

  it('reports a second row of an identifier with no options as a repeated variant', () => {
    const result = buildImportDrafts([['gorra', 'Gorra', '10', '', ''], ['gorra', '', '12', '', '']], fields)
    expect(result.errors).toEqual([{ rowNumber: 3, code: 'DUPLICATE_VARIANT' }])
    expect(result.products).toHaveLength(1)
  })

  it('reports a new identifier without a name', () => {
    const result = buildImportDrafts([['sin-nombre', '', '10', '', '']], fields)
    expect(result.errors).toEqual([{ rowNumber: 2, code: 'NAME_REQUIRED', field: 'name' }])
  })

  it('suffixes the slug when the identifier is already taken in the store', () => {
    const result = buildImportDrafts([['gorra', 'Gorra', '10', '', '']], fields, { existingSlugs: ['gorra'] })
    expect(result.products[0].slug).toBe('gorra-2')
  })
})

describe('stripHtml', () => {
  it('drops tags, turns block ends into line breaks and decodes entities', () => {
    expect(stripHtml('<p>Hola <b>mundo</b></p><p>Segunda &amp; &quot;tercera&quot;&nbsp;línea</p>')).toBe('Hola mundo\nSegunda & "tercera" línea')
    expect(stripHtml('uno<br>dos<br/>tres')).toBe('uno\ndos\ntres')
    expect(stripHtml('<ul><li>a</li><li>b</li></ul>')).toBe('a\nb')
  })

  it('leaves plain text alone', () => {
    expect(stripHtml('  Una gorra de 5 < 6 cm  ')).toBe('Una gorra de 5 < 6 cm')
    expect(stripHtml('Sin etiquetas')).toBe('Sin etiquetas')
  })
})

describe('detectImportPlatform and findIgnoredColumns', () => {
  it('detects Tienda Nube by its identifier column and nothing else', () => {
    expect(detectImportPlatform(['Identificador de URL', 'Nombre'])).toBe('tiendanube')
    expect(detectImportPlatform(['Nombre', 'Precio'])).toBe('generic')
  })

  it('does not list a column with no data', () => {
    expect(findIgnoredColumns(['Nombre', 'Precio promocional', 'Tags'], [['A', '', ''], ['B', ' ', '']])).toEqual([])
    expect(findIgnoredColumns(['Nombre', 'Precio promocional'], [['A', '5']])).toEqual([
      { header: 'Precio promocional', reason: 'PROMOTIONAL_PRICE' },
    ])
  })
})
