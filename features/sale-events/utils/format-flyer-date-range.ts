import { DEFAULT_TIME_ZONE } from '@/features/global/constants/time-zone.constants';

const FLYER_DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  timeZone: DEFAULT_TIME_ZONE,
};

/**
 * Format Flyer Date Range
 *
 * "1 nov – 5 nov" for the campaign flyer. The flyer is built on the server,
 * which runs in UTC, so the day is taken in the store's zone (DEFAULT_TIME_ZONE)
 * — a campaign ending 05/11 at 23:00 in Argentina used to read "6 nov".
 */
export function formatFlyerDateRange(startAt: Date | string, endAt: Date | string | null): string {
  const start = new Date(startAt).toLocaleDateString('es-AR', FLYER_DATE_OPTIONS);
  if (!endAt) return `Desde ${start}`;

  const end = new Date(endAt).toLocaleDateString('es-AR', FLYER_DATE_OPTIONS);
  return `${start} – ${end}`;
}
