import { MONEY_EMPTY_PLACEHOLDER, MONEY_LOCALE } from '@/features/global/constants/money.constants'
import { DEFAULT_TIME_ZONE } from '@/features/global/constants/time-zone.constants'

/**
 * Display date utilities
 *
 * `dd/MM/yyyy` and `dd/MM/yyyy HH:mm` (24 h) in the business time zone. The
 * parts are put together by hand so the order and separators never depend on
 * the ICU version of the runtime.
 */
function getParts(date: Date | string | null | undefined, timeZone: string) {
  if (date === null || date === undefined) return null
  const instant = typeof date === 'string' ? new Date(date) : date
  if (Number.isNaN(instant.getTime())) return null

  const parts = new Intl.DateTimeFormat(MONEY_LOCALE, {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(instant)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  // Intl can format midnight as "24" with hour12: false
  const hour = get('hour') === '24' ? '00' : get('hour')
  return { day: get('day'), month: get('month'), year: get('year'), hour, minute: get('minute') }
}

/** A date-only string ('YYYY-MM-DD') is parsed as UTC midnight. Invalid or missing input gives the em dash. */
export function formatDisplayDate(date: Date | string | null | undefined, timeZone: string = DEFAULT_TIME_ZONE): string {
  const parts = getParts(date, timeZone)
  if (!parts) return MONEY_EMPTY_PLACEHOLDER
  return `${parts.day}/${parts.month}/${parts.year}`
}

/** Invalid or missing input gives the em dash. */
export function formatDisplayDateTime(date: Date | string | null | undefined, timeZone: string = DEFAULT_TIME_ZONE): string {
  const parts = getParts(date, timeZone)
  if (!parts) return MONEY_EMPTY_PLACEHOLDER
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`
}
