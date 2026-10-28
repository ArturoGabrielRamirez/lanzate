import { format, isValid, parse } from 'date-fns';

/**
 * Datetime-local Field Values
 *
 * An `<input type="datetime-local">` shows and reads the browser's LOCAL time
 * as `YYYY-MM-DDTHH:mm`. The campaign form used to fill it with
 * `toISOString().slice(0, 16)` — UTC — and read it back as local, so every
 * saved edit moved the campaign by the UTC offset (+3h in Argentina), even
 * without touching the dates. Both directions now use local time, so an
 * untouched field keeps the same instant.
 */

const DATETIME_LOCAL_FORMAT = "yyyy-MM-dd'T'HH:mm";

export function toDatetimeLocalValue(date?: Date | string | null): string {
  if (!date) return '';
  const d = new Date(date);
  return isValid(d) ? format(d, DATETIME_LOCAL_FORMAT) : '';
}

export function fromDatetimeLocalValue(value?: string | null): Date | undefined {
  if (!value) return undefined;
  const d = parse(value, DATETIME_LOCAL_FORMAT, new Date());
  return isValid(d) ? d : undefined;
}
