const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Whether `value` is a `YYYY-MM-DD` that is a day of the calendar:
 * `2026-02-31` parses (and would roll over to March 3), so the parts are
 * rebuilt as a UTC date and compared with the text, like `parseDateOnly` in
 * `time-zone.ts` reads them. Used by the balance filters (stage 17) and the
 * off-drawer expense's day (stage 18).
 */
export function isCalendarDay(value: string): boolean {
  if (!DATE_ONLY.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
