/**
 * Format Day Utility
 *
 * Pure function — no side effects, no Prisma, no Next.js APIs.
 */

/** `YYYY-MM-DD` of a date input as `DD/MM/YYYY`, without going through a Date (no time zone shift). */
export function formatDay(day: string): string {
  const [year, month, date] = day.split('-');
  return year && month && date ? `${date}/${month}/${year}` : day;
}
