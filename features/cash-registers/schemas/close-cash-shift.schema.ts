import { OrderPaymentMethod } from '@prisma/client';
import * as yup from 'yup';

import { CASH_AMOUNT_MAX } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';

/** Whether a number has at most two decimal places, tolerant of float rounding. */
function hasAtMostTwoDecimals(value: number | undefined): boolean {
  if (value === undefined) return true;
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

const declaredLineSchema = yup.object({
  method: yup
    .mixed<OrderPaymentMethod>()
    .oneOf(Object.values(OrderPaymentMethod), CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .required('errors.required'),
  customKey: yup.string().trim().optional(),
  amount: yup
    .number()
    .transform((value) => (Number.isNaN(value) ? undefined : value))
    .required('errors.required')
    .min(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .max(CASH_AMOUNT_MAX, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, hasAtMostTwoDecimals),
});

/**
 * Close Cash Shift Schema
 *
 * Shape only (spec §4.5). The reason-required-by-tolerance check and the
 * blind-close reveal check can't happen here — the real expected cash and the
 * store's tolerance are only known inside `closeCashShiftService`'s
 * transaction — so it re-checks both there and throws
 * `CASH_SHIFT_CLOSE_REASON_REQUIRED` / `CASH_SHIFT_REVEAL_REQUIRED` itself.
 * `withdrawal ≤ countedCash` IS a same-form check, done here.
 */
export const closeCashShiftSchema = yup.object({
  shiftId: yup.string().trim().required('errors.required'),
  countedCash: yup
    .number()
    .transform((value) => (Number.isNaN(value) ? undefined : value))
    .required('errors.required')
    .min(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .max(CASH_AMOUNT_MAX, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, hasAtMostTwoDecimals),
  declared: yup.array(declaredLineSchema).optional(),
  differenceReason: yup.string().trim().max(500, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).optional(),
  withdrawal: yup
    .number()
    .transform((value) => (Number.isNaN(value) ? undefined : value))
    .required('errors.required')
    .min(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .max(CASH_AMOUNT_MAX, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, hasAtMostTwoDecimals)
    .test('not-above-counted', CASH_REGISTERS_ERROR_MESSAGES.WITHDRAWAL_EXCEEDS_COUNT, function withdrawalNotAboveCounted(value) {
      const countedCash = (this.parent as { countedCash?: number }).countedCash;
      if (value === undefined || countedCash === undefined) return true;
      return value <= countedCash;
    }),
});

export type CloseCashShiftSchemaInput = yup.InferType<typeof closeCashShiftSchema>;

/**
 * The POS close dialog's own fields (stage 10, spec §6.1), checked step by
 * step with `trigger`. The reason-past-tolerance check depends on the
 * expected cash, which is not a form field: the dialog's hook checks it, and
 * the server checks it again against the real expected. `mpVerified` lines
 * are never declared, so their amount is ignored. The empty withdrawal is 0.
 */
export const closeCashShiftFormSchema = yup.object({
  countedCash: yup
    .number()
    .transform((value) => (Number.isNaN(value) ? undefined : value))
    .required('errors.required')
    .min(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .max(CASH_AMOUNT_MAX, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, hasAtMostTwoDecimals),
  declared: yup.array(
    yup.object({
      amount: yup
        .number()
        .transform((value) => (Number.isNaN(value) ? undefined : value))
        .nullable()
        .min(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
        .max(CASH_AMOUNT_MAX, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
        .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, (value) => hasAtMostTwoDecimals(value ?? undefined)),
    }),
  ),
  differenceReason: yup.string().trim().max(500, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).default(''),
  withdrawal: yup
    .number()
    .transform((value) => (Number.isNaN(value) ? undefined : value))
    .nullable()
    .min(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .max(CASH_AMOUNT_MAX, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, (value) => hasAtMostTwoDecimals(value ?? undefined))
    .test('not-above-counted', CASH_REGISTERS_ERROR_MESSAGES.WITHDRAWAL_EXCEEDS_COUNT, function withdrawalNotAboveCounted(value) {
      const countedCash = (this.parent as { countedCash?: number | null }).countedCash;
      if (value == null || countedCash == null) return true;
      return value <= countedCash;
    }),
});
