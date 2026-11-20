import * as yup from 'yup';

import { CASH_AMOUNT_MAX } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';

/** Whether a number has at most two decimal places, tolerant of float rounding. */
function hasAtMostTwoDecimals(value: number | undefined): boolean {
  if (value === undefined) return true;
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

/**
 * Correct Cash Shift Count Schema
 *
 * Shape only (spec §4.6): `correctedCountedCash` is a count (spec §3.2),
 * bound by `CASH_AMOUNT_MAX`; `reason` 1-500. "The shift is closed" is checked
 * by the service under the shift's lock.
 */
export const correctCashShiftCountSchema = yup.object({
  shiftId: yup.string().trim().required('errors.required'),
  correctedCountedCash: yup
    .number()
    .transform((value) => (Number.isNaN(value) ? undefined : value))
    .required('errors.required')
    .min(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .max(CASH_AMOUNT_MAX, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, hasAtMostTwoDecimals),
  reason: yup.string().trim().min(1, 'errors.required').max(500, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).required('errors.required'),
});

export type CorrectCashShiftCountSchemaInput = yup.InferType<typeof correctCashShiftCountSchema>;

/** What the "Corregir conteo" dialog validates: the shift id comes from the page, not the form. */
export const correctCashShiftCountFormSchema = correctCashShiftCountSchema.pick(['correctedCountedCash', 'reason']);
