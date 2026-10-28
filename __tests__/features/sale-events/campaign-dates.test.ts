/**
 * Campaign & Lot Dates Tests (pending item: "la fecha se corre +3h al editar")
 *
 * - The campaign form's datetime-local field shows and reads LOCAL time: an
 *   edit that doesn't touch the dates keeps the same instant (it used to add
 *   the UTC offset on every save — +3h in Argentina).
 * - The flyer (built on the UTC server) shows Argentina's calendar day.
 * - A lot's expiry (a UTC calendar date) is compared with today in Argentina,
 *   not with the server's UTC day (lots used to expire at 21:00 the day before).
 */

import { afterAll, beforeAll, describe, expect, it } from 'bun:test'

import { isBatchExpired } from '@/features/product-expiry/utils/plan-batch-movements'
import { fromDatetimeLocalValue, toDatetimeLocalValue } from '@/features/sale-events/utils/datetime-local'
import { formatFlyerDateRange } from '@/features/sale-events/utils/format-flyer-date-range'

const originalTz = process.env.TZ

function inTimeZone(tz: string, fn: () => void) {
  process.env.TZ = tz
  try {
    fn()
  } finally {
    process.env.TZ = originalTz
  }
}

afterAll(() => {
  process.env.TZ = originalTz
})

describe('datetime-local field (campaign form)', () => {
  it('shows local time: 15:00 UTC is "12:00" in Argentina', () => {
    inTimeZone('America/Argentina/Buenos_Aires', () => {
      expect(toDatetimeLocalValue(new Date('2026-11-05T15:00:00Z'))).toBe('2026-11-05T12:00')
    })
  })

  it('an untouched edit keeps the same instant (round trip), in Argentina and in UTC', () => {
    const saved = new Date('2026-11-05T15:00:00Z')
    for (const tz of ['America/Argentina/Buenos_Aires', 'UTC']) {
      inTimeZone(tz, () => {
        expect(fromDatetimeLocalValue(toDatetimeLocalValue(saved))?.toISOString()).toBe(saved.toISOString())
      })
    }
  })

  it('empty values stay empty', () => {
    expect(toDatetimeLocalValue(undefined)).toBe('')
    expect(toDatetimeLocalValue('not a date')).toBe('')
    expect(fromDatetimeLocalValue('')).toBeUndefined()
  })
})

describe('flyer date range', () => {
  beforeAll(() => {
    process.env.TZ = 'UTC'
  })

  it('shows Argentina\'s day even when the server runs in UTC', () => {
    // Ends 05/11 at 23:00 in Argentina = 06/11 02:00 UTC
    const range = formatFlyerDateRange(new Date('2026-11-01T13:00:00Z'), new Date('2026-11-06T02:00:00Z'))
    expect(range).toContain('5')
    expect(range).not.toContain('6')
  })

  it('open-ended campaigns say "Desde"', () => {
    expect(formatFlyerDateRange(new Date('2026-11-01T13:00:00Z'), null)).toMatch(/^Desde /)
  })
})

describe('lot expiry uses today in Argentina', () => {
  // Lot expiring 04/11 (calendar date, stored as UTC midnight)
  const expiry = new Date('2026-11-04T00:00:00Z')

  it('is still good on 04/11 at 22:00 Argentina (01:00 UTC on 05/11)', () => {
    inTimeZone('UTC', () => {
      expect(isBatchExpired(expiry, new Date('2026-11-05T01:00:00Z'))).toBe(false)
    })
  })

  it('is expired on 05/11 at 00:30 Argentina', () => {
    inTimeZone('UTC', () => {
      expect(isBatchExpired(expiry, new Date('2026-11-05T03:30:00Z'))).toBe(true)
    })
  })

  it('same answer whatever the server zone', () => {
    inTimeZone('America/Argentina/Buenos_Aires', () => {
      expect(isBatchExpired(expiry, new Date('2026-11-05T01:00:00Z'))).toBe(false)
      expect(isBatchExpired(expiry, new Date('2026-11-05T03:30:00Z'))).toBe(true)
    })
  })
})
