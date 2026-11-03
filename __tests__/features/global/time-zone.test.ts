import { describe, expect, it } from 'bun:test'

import { endOfDayInTimeZone, formatDateInTimeZone, startOfDayInTimeZone } from '@/features/global/utils/time-zone'

describe('formatDateInTimeZone', () => {
  it('uses the target time zone, not UTC — a UTC-early-morning instant is still "yesterday" in Argentina', () => {
    // 2026-11-16T01:00:00Z is 2026-11-15 22:00 in Argentina (UTC-3)
    expect(formatDateInTimeZone(new Date('2026-11-16T01:00:00.000Z'))).toBe('2026-11-15')
    // 2026-11-16T04:00:00Z is 2026-11-16 01:00 in Argentina
    expect(formatDateInTimeZone(new Date('2026-11-16T04:00:00.000Z'))).toBe('2026-11-16')
  })
})

describe('startOfDayInTimeZone / endOfDayInTimeZone', () => {
  it('anchors a calendar date to Argentina midnight and 23:59:59.999, as UTC instants', () => {
    // Argentina is fixed UTC-3 year-round (no DST since 2009): midnight there is 03:00 UTC
    expect(startOfDayInTimeZone('2026-11-15').toISOString()).toBe('2026-11-15T03:00:00.000Z')
    expect(endOfDayInTimeZone('2026-11-15').toISOString()).toBe('2026-11-16T02:59:59.999Z')
  })

  it('a one-day promo: end of day is after start of day, less than 24h apart', () => {
    const start = startOfDayInTimeZone('2026-11-15')
    const end = endOfDayInTimeZone('2026-11-15')
    expect(end.getTime()).toBeGreaterThan(start.getTime())
    expect(end.getTime() - start.getTime()).toBe(24 * 3600_000 - 1)
  })

  it('round-trips with formatDateInTimeZone', () => {
    expect(formatDateInTimeZone(startOfDayInTimeZone('2026-03-01'))).toBe('2026-03-01')
    expect(formatDateInTimeZone(endOfDayInTimeZone('2026-03-01'))).toBe('2026-03-01')
  })

  it('works across a month boundary', () => {
    expect(startOfDayInTimeZone('2026-11-30').toISOString()).toBe('2026-11-30T03:00:00.000Z')
    expect(endOfDayInTimeZone('2026-11-30').toISOString()).toBe('2026-12-01T02:59:59.999Z')
  })
})
