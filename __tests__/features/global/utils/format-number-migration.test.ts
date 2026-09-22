/**
 * formatNumber Migration Tests
 *
 * Verifies that formatNumber produces the correct output for the
 * quantity and percentage display patterns migrated in Group 3.
 * All tests use the default es-AR locale.
 */

import { describe, it, expect } from 'bun:test'

import { formatNumber } from '@/features/global/utils/format-currency'

describe('formatNumber — quantity display', () => {
  it('formats a stock count with es-AR thousands separator and no decimal part', () => {
    // 1234 units → "1.234" (period = thousands separator in es-AR)
    expect(formatNumber(1234)).toBe('1.234')
  })

  it('formats a large stock count with multiple thousands groups', () => {
    // 12345 units → "12.345"
    expect(formatNumber(12345)).toBe('12.345')
  })
})

describe('formatNumber — percentage display', () => {
  it('formats a percentage value with 1 decimal using es-AR comma decimal separator', () => {
    // 84.7% → "84,7" (comma = decimal separator in es-AR; % symbol stays in JSX)
    expect(formatNumber(84.7, { maximumFractionDigits: 1, minimumFractionDigits: 1 })).toBe('84,7')
  })

  it('rounds a percentage value to 1 decimal place', () => {
    // 84.75 with 1 decimal → "84,8" (rounded up)
    expect(formatNumber(84.75, { maximumFractionDigits: 1, minimumFractionDigits: 1 })).toBe('84,8')
  })
})
