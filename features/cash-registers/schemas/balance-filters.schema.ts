import * as yup from 'yup';

import { isCalendarDay } from '@/features/cash-registers/utils/is-calendar-day';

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
