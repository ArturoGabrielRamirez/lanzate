import { formatDateInTimeZone } from '@/features/global/utils/time-zone';

/**
 * Group By Argentina Day
 *
 * Splits items by the Argentine calendar day (`YYYY-MM-DD`) of an instant of
 * each one, oldest day first. "Cada pago cuenta en su día" (requirements §12):
 * a payment at 23:30 in Buenos Aires is 02:30 UTC of the next day, and still
 * counts on the day it was made. The day comes from `formatDateInTimeZone`
 * (fixed Argentine zone), never from the server's or the browser's clock.
 *
 * Pure: the balance uses it for the collected per day and the differences per
 * closing day (spec §4.14).
 */
export function groupByArgentinaDay<T>(items: readonly T[], getInstant: (item: T) => Date): { day: string; items: T[] }[] {
  const byDay = new Map<string, T[]>();
  for (const item of items) {
    const day = formatDateInTimeZone(getInstant(item));
    const bucket = byDay.get(day);
    if (bucket) bucket.push(item);
    else byDay.set(day, [item]);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, dayItems]) => ({ day, items: dayItems }));
}
