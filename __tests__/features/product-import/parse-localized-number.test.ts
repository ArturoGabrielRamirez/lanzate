/**
 * parseLocalizedNumber (R-17)
 *
 * Prices and stock come typed by people: "1.500", "1.234,56", "$ 10,5", "1,234.56".
 */
import { describe, expect, it } from 'bun:test'

import { parseLocalizedNumber } from '@/features/product-import/utils/parse-localized-number'

const value = (raw: string) => {
  const parsed = parseLocalizedNumber(raw)
  return parsed.ok ? parsed.value : 'invalid'
}

describe('parseLocalizedNumber', () => {
  it('treats empty text as no value', () => {
    expect(value('')).toBeNull()
    expect(value('   ')).toBeNull()
  })

  it('reads integers and plain decimals', () => {
    expect(value('1500')).toBe(1500)
    expect(value('10,5')).toBe(10.5)
    expect(value('10.5')).toBe(10.5)
    expect(value('1500.50')).toBe(1500.5)
  })

  it('reads Argentine thousands and decimals', () => {
    expect(value('1.500')).toBe(1500)
    expect(value('1.234,56')).toBe(1234.56)
    expect(value('1.234.567')).toBe(1234567)
    expect(value('12.500,5')).toBe(12500.5)
  })

  it('reads US thousands and decimals', () => {
    expect(value('1,234.56')).toBe(1234.56)
    expect(value('1,234,567')).toBe(1234567)
  })

  it('reads a leading zero before the dot as a decimal', () => {
    expect(value('0.500')).toBe(0.5)
  })

  it('ignores currency symbols and spaces', () => {
    expect(value('$ 1.500')).toBe(1500)
    expect(value('ARS 2.000,50')).toBe(2000.5)
    expect(value('1 500')).toBe(1500)
  })

  it('reads negatives', () => {
    expect(value('-5')).toBe(-5)
  })

  it('rejects text and malformed numbers', () => {
    expect(value('abc')).toBe('invalid')
    expect(value('12abc')).toBe('invalid')
    expect(value('1.2.3,4,5.6')).toBe('invalid')
    expect(value('-')).toBe('invalid')
    expect(value('.')).toBe('invalid')
  })
})
