import * as yup from 'yup';

import { CASH_AMOUNT_MAX } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';

/** Whether a number has at most two decimal places, tolerant of float rounding. */
function hasAtMostTwoDecimals(value: number | undefined): boolean {
  if (value === undefined) return true;
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

/**
 * Open Cash Shift Schema
 *
 * Shape only (spec §4.3). "`differenceReason` required when the difference
 * isn't zero" is NOT checked here — the real expected cash is only known
 * inside the transaction (`getStoreCashSettingsData` after the store lock),
 * so `openCashShiftService` re-checks it there against the real opening
 * expected cash and throws `CASH_SHIFT_OPENING_REASON_REQUIRED` itself.
 */
export const openCashShiftSchema = yup.object({
  storeId: yup.string().trim().required('errors.required'),
  branchId: yup.string().trim().required('errors.required'),
  registerId: yup.string().trim().required('errors.required'),
  countedCash: yup
    .number()
    .transform((value) => (Number.isNaN(value) ? undefined : value))
    .required('errors.required')
    .min(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .max(CASH_AMOUNT_MAX, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, hasAtMostTwoDecimals),
  differenceReason: yup.string().trim().max(500, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).optional(),
  clientReferenceId: yup.string().uuid(CASH_REGISTERS_ERROR_MESSAGES.INVALID_REFERENCE).optional(),
});

export type OpenCashShiftSchemaInput = yup.InferType<typeof openCashShiftSchema>;

/**
 * The POS open-shift dialog's own fields (stage 9, spec §6.1). The dialog adds
 * `storeId` when it calls `openCashShiftAction`, which validates again with
 * the schema above. "Motivo obligatorio si difiere" depends on the picked
 * register's `lastClosedCash`, which is not a form field: the dialog checks
 * it on submit, and the server checks it again against the real expected cash.
 */
export const openCashShiftFormSchema = yup.object({
  branchId: yup.string().trim().required('errors.required'),
  registerId: yup.string().trim().required('errors.required'),
  countedCash: yup
    .number()
    .transform((value) => (Number.isNaN(value) ? undefined : value))
    .required('errors.required')
    .min(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .max(CASH_AMOUNT_MAX, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, hasAtMostTwoDecimals),
  differenceReason: yup.string().trim().max(500, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).default(''),
});
