import { SHIFT_DATE_TIME_OPTIONS } from '@/features/cash-registers/utils/format-shift-opened-at';

/**
 * "13/11/2026, 09:12" for the closing ticket: the time zone is pinned, because
 * the ticket renders on the server, which runs in UTC (same approach as
 * `formatShiftOpenedAt`, with the year: a ticket is kept).
 */
export function formatReceiptDateTime(date: Date | string): string {
  return new Intl.DateTimeFormat('es-AR', { ...SHIFT_DATE_TIME_OPTIONS, year: 'numeric' })
    .format(new Date(date))
    .replace(/\s/g, ' ');
}
