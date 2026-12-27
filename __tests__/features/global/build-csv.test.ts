/**
 * buildCsv
 *
 * Covers: BOM at the start, comma separator, \r\n line ends, quoting of cells with comma / quote /
 * line break, quote doubling, leading ' on cells that start with = + - @ tab or CR (plain numbers,
 * negative ones included, are left alone), header-only for no rows.
 */

import { describe, expect, it } from 'bun:test'

import { buildCsv } from '@/features/global/utils/build-csv'

describe('buildCsv', () => {
  it('starts with the UTF-8 BOM and uses \\r\\n line ends', () => {
    const csv = buildCsv(['a', 'b'], [['1', '2']])
    expect(csv.startsWith('﻿')).toBe(true)
    expect(csv).toBe('﻿a,b\r\n1,2\r\n')
  })

  it('writes only the header when there are no rows', () => {
    expect(buildCsv(['a', 'b'], [])).toBe('﻿a,b\r\n')
  })

  it('quotes cells with commas, quotes and line breaks, doubling the quotes', () => {
    const csv = buildCsv(['a'], [['x,y'], ['say "hi"'], ['l1\nl2']])
    expect(csv).toContain('"x,y"')
    expect(csv).toContain('"say ""hi"""')
    expect(csv).toContain('"l1\nl2"')
  })

  it('prefixes a quote to cells that start like a formula', () => {
    const cells = ['=SUM(A1)', '+5', '-1+2', '-5.00abc', '@x', '\tfoo']
    const csv = buildCsv(['a'], cells.map((cell) => [cell]))
    for (const cell of cells) expect(csv).toContain(`\r\n'${cell}\r\n`)
    expect(buildCsv(['a'], [['ok=1']])).toBe('﻿a\r\nok=1\r\n')
  })

  it('prefixes a cell that starts with a carriage return, before quoting', () => {
    expect(buildCsv(['a'], [['\rfoo']])).toBe('﻿a\r\n"\'\rfoo"\r\n')
  })

  it('leaves plain numbers alone, negative ones included', () => {
    const csv = buildCsv(['a'], [['-5.00'], ['-5'], ['5.5'], ['0']])
    expect(csv).toBe('﻿a\r\n-5.00\r\n-5\r\n5.5\r\n0\r\n')
  })

  it('escapes the header too', () => {
    expect(buildCsv(['a,b', '=x'], [])).toBe('﻿"a,b",\'=x\r\n')
  })
})
