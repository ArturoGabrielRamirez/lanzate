import { CashRegisterMode } from '@prisma/client';
import * as yup from 'yup';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order';

/** Whether a number has at most two decimal places, tolerant of float rounding. */
function hasAtMostTwoDecimals(value: number | null | undefined): boolean {
  if (value === undefined || value === null) return true;
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

/**
 * Update Store Cash Settings Schema
 *
 * Shape only (spec §4.1). `closeTolerance` and `largeExpenseThreshold` are
 * "single-operation" amounts (spec §3.2): bound by `ORDER_MAX_TOTAL`, not
 * `CASH_AMOUNT_MAX`. The flag check (`CASH_REGISTERS_NOT_AVAILABLE`) and "no
 * open shifts when moving to DISABLED" (`CASH_SETTINGS_OPEN_SHIFTS`) are real
 * checks the service makes inside its transaction, not shape validation.
 */
export const updateStoreCashSettingsSchema = yup.object({
  storeId: yup.string().trim().required('errors.required'),
  mode: yup
    .mixed<CashRegisterMode>()
    .oneOf(Object.values(CashRegisterMode), CASH_REGISTERS_ERROR_MESSAGES.MODE_INVALID)
    .required('errors.required'),
  closeTolerance: yup
    .number()
    .transform((value) => (Number.isNaN(value) ? undefined : value))
    .required('errors.required')
    .min(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .max(ORDER_MAX_TOTAL, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, hasAtMostTwoDecimals),
  blindClose: yup.boolean().required('errors.required'),
  largeExpenseThreshold: yup
    .number()
    .typeError(CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .moreThan(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .max(ORDER_MAX_TOTAL, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, hasAtMostTwoDecimals)
    .nullable()
    .defined(),
});

export type UpdateStoreCashSettingsSchemaInput = yup.InferType<typeof updateStoreCashSettingsSchema>;
