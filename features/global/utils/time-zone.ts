import { DEFAULT_TIME_ZONE } from '@/features/global/constants/time-zone.constants'

/**
 * Time Zone Utilities
 *
 * Business-timezone date math using only native `Intl` (no date-fns-tz,
 * no Luxon). Same principle as plan-batch-movements.ts's `todayFormatter`
 * (format "now" with a fixed `timeZone`), extended to resolve an exact UTC
 * instant for a calendar date's start/end of day — used by sale events (D6)
 * so a promo's start/end is always anchored to Argentina, never to whoever's
 * browser or server happens to be running the code.
 */

/** 'YYYY-MM-DD' calendar date of `date` in `timeZone` (default: Argentina). */
export function formatDateInTimeZone(date: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

/**
 * The UTC instant for a given wall-clock date and time as seen in `timeZone`.
 * Standard "guess in UTC, measure the offset with Intl, correct" trick: works
 * for any IANA zone, including ones with DST — unlike hardcoding an offset.
 */
function zonedWallTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  ms: number,
  timeZone: string,
): Date {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute, second, ms))
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(guess)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  // Intl can format midnight as "24" instead of "00" with hour12: false
  const formattedHour = get('hour') === 24 ? 0 : get('hour')
  const asIfUtc = Date.UTC(get('year'), get('month') - 1, get('day'), formattedHour, get('minute'), get('second'), ms)
  return new Date(guess.getTime() - (asIfUtc - guess.getTime()))
}

function parseDateOnly(dateStr: string): [number, number, number] {
  const [y, m, d] = dateStr.split('-').map(Number)
  return [y, m, d]
}

/** 00:00:00.000 of `dateStr` ('YYYY-MM-DD') in `timeZone` (default: Argentina), as a UTC instant. */
export function startOfDayInTimeZone(dateStr: string, timeZone: string = DEFAULT_TIME_ZONE): Date {
  const [y, m, d] = parseDateOnly(dateStr)
  return zonedWallTimeToUtc(y, m, d, 0, 0, 0, 0, timeZone)
}

/**
 * 23:59:59.999 of `dateStr` ('YYYY-MM-DD') in `timeZone` (default: Argentina),
 * as a UTC instant — the inclusive end of that day (D6).
 */
export function endOfDayInTimeZone(dateStr: string, timeZone: string = DEFAULT_TIME_ZONE): Date {
  const [y, m, d] = parseDateOnly(dateStr)
  return zonedWallTimeToUtc(y, m, d, 23, 59, 59, 999, timeZone)
}
