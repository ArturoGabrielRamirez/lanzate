/**
 * An Argentine day of the balance (`YYYY-MM-DD`) as `DD/MM/YYYY`. Plain text
 * work, no `Date`: the day is already the Argentine one, and parsing it would
 * move it to the server's or the browser's zone.
 */
export function formatBalanceDay(day: string): string {
  const [year, month, date] = day.split('-');
  return year && month && date ? `${date}/${month}/${year}` : day;
}
