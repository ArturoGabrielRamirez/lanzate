/**
 * buildCsv
 *
 * Covers: BOM at the start, comma separator, \r\n line ends, quoting of cells with comma / quote /
 * line break, quote doubling, leading ' on cells that start with = + - @, header-only for no rows.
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
    const csv = buildCsv(['a'], [['=SUM(A1)'], ['+1'], ['-1'], ['@x'], ['ok=1']])
    expect(csv).toContain("\r\n'=SUM(A1)\r\n")
    expect(csv).toContain("\r\n'+1\r\n")
    expect(csv).toContain("\r\n'-1\r\n")
    expect(csv).toContain("\r\n'@x\r\n")
    expect(csv).toContain('\r\nok=1\r\n')
  })

  it('escapes the header too', () => {
    expect(buildCsv(['a,b', '=x'], [])).toBe('﻿"a,b",\'=x\r\n')
  })
})
