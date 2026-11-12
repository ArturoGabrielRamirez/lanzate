/**
 * parseCsv / detectCsvDelimiter (R-17)
 *
 * Covers the file shapes people really upload: Excel's "CSV (separado por punto y coma)",
 * quoted cells with commas and line breaks, BOM, CRLF and blank lines.
 */
import { describe, expect, it } from 'bun:test'

import { detectCsvDelimiter, parseCsv } from '@/features/product-import/utils/parse-csv'

describe('detectCsvDelimiter', () => {
  it('detects comma, semicolon and tab', () => {
    expect(detectCsvDelimiter('a,b,c\n1,2,3')).toBe(',')
    expect(detectCsvDelimiter('a;b;c\n1;2;3')).toBe(';')
    expect(detectCsvDelimiter('a\tb\tc\n1\t2\t3')).toBe('\t')
  })

  it('ignores delimiters inside quotes', () => {
    expect(detectCsvDelimiter('"a,b,c";d;e')).toBe(';')
  })

  it('defaults to comma when there is no delimiter', () => {
    expect(detectCsvDelimiter('solo')).toBe(',')
  })
})

describe('parseCsv', () => {
  it('parses plain rows with LF and CRLF', () => {
    expect(parseCsv('a,b\n1,2\r\n3,4').rows).toEqual([['a', 'b'], ['1', '2'], ['3', '4']])
  })

  it('strips the BOM', () => {
    expect(parseCsv('﻿nombre,precio\nA,1').rows[0]).toEqual(['nombre', 'precio'])
  })

  it('handles quoted cells with delimiters, doubled quotes and line breaks', () => {
    const { rows } = parseCsv('nombre,descripcion\n"Remera, azul","Dice ""hola""\nsegunda linea"')
    expect(rows[1]).toEqual(['Remera, azul', 'Dice "hola"\nsegunda linea'])
  })

  it('drops rows whose cells are all blank', () => {
    expect(parseCsv('a,b\n,\n  , \n1,2\n').rows).toEqual([['a', 'b'], ['1', '2']])
  })

  it('keeps a last row without a trailing newline and empty trailing cells', () => {
    expect(parseCsv('a,b,c\n1,,').rows[1]).toEqual(['1', '', ''])
  })

  it('skips the Excel "sep=" line and uses the separator it declares', () => {
    const result = parseCsv('﻿sep=;\r\nNombre;Precio\r\nGorra;1500,50')
    expect(result.delimiter).toBe(';')
    expect(result.rows).toEqual([['Nombre', 'Precio'], ['Gorra', '1500,50']])
  })

  it('trusts the "sep=" line over what the first line looks like', () => {
    const result = parseCsv('sep=;\nNombre,x;Precio\nGorra,y;10')
    expect(result.delimiter).toBe(';')
    expect(result.rows[0]).toEqual(['Nombre,x', 'Precio'])
  })

  it('does not take a header that merely starts with "sep" for the directive', () => {
    expect(parseCsv('sep,Precio\nA,1').rows[0]).toEqual(['sep', 'Precio'])
  })

  it('reads a semicolon file', () => {
    const result = parseCsv('nombre;precio\nGorra;1500,50')
    expect(result.delimiter).toBe(';')
    expect(result.rows[1]).toEqual(['Gorra', '1500,50'])
  })
})
