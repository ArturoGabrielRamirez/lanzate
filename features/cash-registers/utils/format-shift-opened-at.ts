import { DEFAULT_TIME_ZONE } from '@/features/global/constants/time-zone.constants';

/** Shared with `formatReceiptDateTime` (which adds the year). */
export const SHIFT_DATE_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: DEFAULT_TIME_ZONE,
};

/**
 * "12/11, 09:12": when a shift was opened, the same on the server and in the
 * browser. The time zone is pinned (the server runs in UTC) and the spaces
 * Node and Chrome emit differently are normalized, otherwise React reports a
 * hydration mismatch (same approach as `formatOrderDate`).
 */
export function formatShiftOpenedAt(openedAt: Date | string): string {
  return new Intl.DateTimeFormat('es-AR', SHIFT_DATE_TIME_OPTIONS)
    .format(new Date(openedAt))
    .replace(/\s/g, ' ');
}
