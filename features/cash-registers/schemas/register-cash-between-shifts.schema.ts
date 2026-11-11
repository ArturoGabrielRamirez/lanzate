import * as yup from 'yup';

import { CASH_AMOUNT_MAX } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';

/** Whether a number has at most two decimal places, tolerant of float rounding. */
function hasAtMostTwoDecimals(value: number | undefined): boolean {
  if (value === undefined) return true;
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

/**
 * Register Cash Between Shifts Schema
 *
 * Shape only (spec §4.17), shared by "Retirar efectivo" and "Aportar
 * efectivo": `amount` is a sum-derived amount (spec §3.2), bound by
 * `CASH_AMOUNT_MAX`, not `ORDER_MAX_TOTAL`. "No turno abierto en la caja" and
 * "`amount ≤ lastClosedCash`" (withdraw only) are real checks each service
 * makes inside its transaction, under the register's own lock.
 */
export const registerCashBetweenShiftsSchema = yup.object({
  registerId: yup.string().trim().required('errors.required'),
  amount: yup
    .number()
    .transform((value) => (Number.isNaN(value) ? undefined : value))
    .required('errors.required')
    .moreThan(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .max(CASH_AMOUNT_MAX, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, hasAtMostTwoDecimals),
  reason: yup.string().trim().min(1, 'errors.required').max(500, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).required('errors.required'),
});

export type RegisterCashBetweenShiftsSchemaInput = yup.InferType<typeof registerCashBetweenShiftsSchema>;
