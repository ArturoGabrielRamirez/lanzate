const ORDER_DATE_LOCALE = 'es-AR';
const ORDER_DATE_TIME_ZONE = 'America/Argentina/Buenos_Aires';

/**
 * Formats an order date identically on the server and in the browser.
 * The time zone is pinned (the server runs in UTC) and the narrow no-break
 * spaces that Node and Chrome emit differently around "a. m." are normalized,
 * otherwise React reports a hydration mismatch.
 */
export function formatOrderDate(iso: string | null): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat(ORDER_DATE_LOCALE, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: ORDER_DATE_TIME_ZONE,
  })
    .format(new Date(iso))
    .replace(/[  ]/g, ' ');
}
