/**
 * formatNumber Unit Tests
 *
 * Verifies that formatNumber produces locale-correct output for
 * integer quantities, decimal values, and percentage display values.
 * All tests use the default es-AR locale (period = thousands separator,
 * comma = decimal separator).
 */

import { describe, it, expect } from 'bun:test'

import { formatNumber } from '@/features/global/utils/format-currency'

describe('formatNumber', () => {
  it('formats an integer with es-AR thousands separator and no decimal part', () => {
    expect(formatNumber(1234)).toBe('1.234')
  })

  it('formats a decimal with 1 fraction digit using es-AR separators', () => {
    expect(formatNumber(1234.5, { maximumFractionDigits: 1, minimumFractionDigits: 1 })).toBe('1.234,5')
  })

  it('rounds and formats a percentage value to 1 decimal (number portion only)', () => {
    // 0.847 with 1 decimal → "0,8"  (% symbol stays in JSX)
    expect(formatNumber(0.847, { maximumFractionDigits: 1, minimumFractionDigits: 1 })).toBe('0,8')
  })

  it('accepts a custom locale override', () => {
    // With en-US locale: period as decimal, comma as thousands separator
    expect(formatNumber(1234.5, { maximumFractionDigits: 1, minimumFractionDigits: 1 }, 'en-US')).toBe('1,234.5')
  })
})
