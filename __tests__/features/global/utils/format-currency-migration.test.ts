/**
 * Currency Display Migration Tests
 *
 * Verify that formatCurrency produces the expected Rioplatense format
 * for values previously rendered with toFixed(2) in product cards,
 * billing history, and checkout screens.
 *
 * Note: Intl.NumberFormat uses a non-breaking space (U+00A0) between the
 * currency symbol and the number. Tests use the ' ' escape to make
 * this explicit and avoid invisible character mismatches.
 */

import { describe, it, expect } from 'bun:test'

import { formatCurrency } from '@/features/global/utils/format-currency'

/** ARS with es-AR locale uses non-breaking space between symbol and number */
const NBSP = ' '

describe('formatCurrency — Rioplatense display format', () => {
  it('formats a typical product price with thousands separator and comma decimal', () => {
    // Replaces: $1500.00 (toFixed) → $ 1.500,00 (es-AR)
    expect(formatCurrency(1500)).toBe(`$${NBSP}1.500,00`)
  })

  it('formats zero as $ 0,00', () => {
    // Handles zero price shown on product cards and checkout totals
    expect(formatCurrency(0)).toBe(`$${NBSP}0,00`)
  })

  it('formats a large billing/invoice amount with two-level grouping', () => {
    // Replaces inline Intl.NumberFormat call in billing-history-table
    // and formatCurrencyARS in invoice-pdf-template
    expect(formatCurrency(110120)).toBe(`$${NBSP}110.120,00`)
  })

  it('formats a decimal price with proper comma decimal separator', () => {
    // Replaces $99.99 (toFixed) → $ 99,99 (es-AR) on product variant cards
    expect(formatCurrency(99.99)).toBe(`$${NBSP}99,99`)
  })
})
