import * as yup from 'yup';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A `YYYY-MM-DD` that is a day of the calendar: `2026-02-31` parses (and
 * would roll over to March 3), so the parts are rebuilt as a UTC date and
 * compared with the text, like `parseDateOnly` in `time-zone.ts` reads them.
 */
function isCalendarDay(value: string): boolean {
  if (!DATE_ONLY.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** A URL value: the first one when repeated (`?a=1&a=2`). */
const firstValue = (value: unknown) => (Array.isArray(value) ? value[0] : value);

/** An optional id filter: empty or missing means "all". */
const optionalId = yup
  .string()
  .transform((value, original) => {
    const raw = firstValue(original);
    return typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : null;
  })
  .nullable()
  .default(null);

/** An optional Argentine day, `YYYY-MM-DD`: anything else (empty, malformed, not a real day) means "use the default". */
const optionalDay = yup
  .string()
  .transform((value, original) => {
    const raw = firstValue(original);
    return typeof raw === 'string' && isCalendarDay(raw.trim()) ? raw.trim() : null;
  })
  .nullable()
  .default(null);

/**
 * Balance Filters Schema
 *
 * The balance's URL filters (spec §4.14): first and last Argentine day,
 * branch, register and cashier. It never rejects: a value it can't read
 * becomes `null` and the service uses the default (the last 7 days, all
 * branches), so a hand-edited URL shows the balance instead of an error.
 */
export const balanceFiltersSchema = yup.object({
  from: optionalDay,
  to: optionalDay,
  branchId: optionalId,
  registerId: optionalId,
  cashierUserId: optionalId,
});

export type BalanceFiltersSchemaInput = yup.InferType<typeof balanceFiltersSchema>;
