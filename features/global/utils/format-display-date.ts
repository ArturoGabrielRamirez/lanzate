import { MONEY_LOCALE } from '@/features/global/constants/money.constants'
import { DEFAULT_TIME_ZONE } from '@/features/global/constants/time-zone.constants'

/**
 * Display date utilities
 *
 * `dd/MM/yyyy` and `dd/MM/yyyy HH:mm` (24 h) in the business time zone. The
 * parts are put together by hand so the order and separators never depend on
 * the ICU version of the runtime.
 */
function getParts(date: Date | string, timeZone: string) {
  const parts = new Intl.DateTimeFormat(MONEY_LOCALE, {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(typeof date === 'string' ? new Date(date) : date)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  // Intl can format midnight as "24" with hour12: false
  const hour = get('hour') === '24' ? '00' : get('hour')
  return { day: get('day'), month: get('month'), year: get('year'), hour, minute: get('minute') }
}

export function formatDisplayDate(date: Date | string, timeZone: string = DEFAULT_TIME_ZONE): string {
  const { day, month, year } = getParts(date, timeZone)
  return `${day}/${month}/${year}`
}

export function formatDisplayDateTime(date: Date | string, timeZone: string = DEFAULT_TIME_ZONE): string {
  const { day, month, year, hour, minute } = getParts(date, timeZone)
  return `${day}/${month}/${year} ${hour}:${minute}`
}
