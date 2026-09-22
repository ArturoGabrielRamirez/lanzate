/**
 * Analytics KPI Trend Label Format Tests
 *
 * Verifies the signed-percentage trend label pattern used in
 * analytics-kpi-cards.tsx (formatTrend helper) produces locale-correct
 * output. The component constructs trend labels as:
 *   `${pct > 0 ? '+' : ''}${formatNumber(pct, opts)}%`
 *
 * These tests confirm that the formatNumber call inside that formula
 * produces es-AR comma-decimal output, matching what the user sees in
 * the analytics dashboard.
 */

import { describe, it, expect } from 'bun:test'

import { formatNumber } from '@/features/global/utils/format-currency'

/** Replicates the trend label construction in analytics-kpi-cards.tsx */
function buildTrendLabel(pct: number): string {
  const opts: Intl.NumberFormatOptions = {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  }
  return `${pct > 0 ? '+' : ''}${formatNumber(pct, opts)}%`
}

describe('analytics KPI trend label — formatNumber pattern', () => {
  it('formats a positive trend as a signed percentage with es-AR decimal separator', () => {
    // e.g. revenue increased 12.5% → "+12,5%"
    expect(buildTrendLabel(12.5)).toBe('+12,5%')
  })

  it('formats a negative trend as a signed percentage with es-AR decimal separator', () => {
    // e.g. orders decreased 3.2% → "-3,2%"
    expect(buildTrendLabel(-3.2)).toBe('-3,2%')
  })

  it('formats a zero-change trend with one decimal place', () => {
    // no change: "0,0%" — no sign prefix since pct > 0 is false
    expect(buildTrendLabel(0)).toBe('0,0%')
  })
})
