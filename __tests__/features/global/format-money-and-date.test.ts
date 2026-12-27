/**
 * formatMoney / formatDisplayDate / formatDisplayDateTime
 *
 * Covers:
 * - money in es-AR with a narrow no-break space (U+202F) after the symbol, always 2 decimals
 * - negatives put the minus before the symbol, null/undefined show an em dash
 * - dates as dd/MM/yyyy and dd/MM/yyyy HH:mm (24 h) in the default Argentina time zone
 */

import { describe, expect, it } from 'bun:test'

import { formatDisplayDate, formatDisplayDateTime, formatMoney } from '@/features/global/utils'

const NNBSP = ' '

describe('formatMoney', () => {
  it('formats with thousands dot, decimal comma and a narrow no-break space', () => {
    expect(formatMoney(1234.5)).toBe(`$${NNBSP}1.234,50`)
  })

  it('puts the minus sign before the symbol', () => {
    expect(formatMoney(-5)).toBe(`-$${NNBSP}5,00`)
  })

  it('formats zero', () => {
    expect(formatMoney(0)).toBe(`$${NNBSP}0,00`)
  })

  it('shows an em dash for null and undefined', () => {
    expect(formatMoney(null)).toBe('—')
    expect(formatMoney(undefined)).toBe('—')
  })
})

describe('formatDisplayDate / formatDisplayDateTime', () => {
  it('formats a date-time in Argentina time, 24 h', () => {
    expect(formatDisplayDateTime(new Date('2026-11-29T01:30:00Z'))).toBe('28/11/2026 22:30')
  })

  it('formats a date from an ISO string', () => {
    expect(formatDisplayDate('2026-11-29T01:30:00Z')).toBe('28/11/2026')
  })

  it('honours an explicit time zone', () => {
    expect(formatDisplayDateTime('2026-11-29T01:30:00Z', 'UTC')).toBe('29/11/2026 01:30')
  })

  it('returns the em dash, without throwing, for an invalid or missing date', () => {
    const invalid = ['x', '', new Date('x'), null, undefined] as const
    for (const value of invalid) {
      expect(formatDisplayDate(value)).toBe('—')
      expect(formatDisplayDateTime(value)).toBe('—')
    }
  })

  it('shows midnight as 00, not 24', () => {
    expect(formatDisplayDateTime('2026-11-29T03:05:00Z')).toBe('29/11/2026 00:05')
  })
})
