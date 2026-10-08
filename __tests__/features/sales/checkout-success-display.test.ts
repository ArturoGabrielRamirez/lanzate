/**
 * Checkout Success Overlay Display Tests
 *
 * Verifies that formatCurrency produces the correct Rioplatense format
 * for checkout total values rendered by CheckoutSuccessOverlay.
 *
 * The overlay renders: `#${saleNumber} · ${formatCurrency(result.total)}`
 * These tests confirm the total portion is correctly formatted.
 *
 * Note: Intl.NumberFormat uses a non-breaking space (U+00A0) between the
 * currency symbol and the number.
 */

import { describe, it, expect } from 'bun:test'

import { formatCurrency } from '@/features/global/utils/format-currency'

/** ARS with es-AR locale uses non-breaking space between symbol and number */
const NBSP = ' '

describe('checkout success overlay — total display format', () => {
  it('formats a typical sale total in the Rioplatense convention', () => {
    // A common checkout total rendered after a successful POS transaction
    expect(formatCurrency(1500)).toBe(`$${NBSP}1.500,00`)
  })

  it('formats a sale total with cents (decimal values)', () => {
    // A total like ARS 2750.50 shows decimal portion with comma separator
    expect(formatCurrency(2750.5)).toBe(`$${NBSP}2.750,50`)
  })
})
