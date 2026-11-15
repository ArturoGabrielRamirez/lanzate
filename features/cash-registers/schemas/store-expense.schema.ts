import * as yup from 'yup';

import {
  STORE_EXPENSE_CATEGORIES,
  STORE_EXPENSE_DESCRIPTION_MAX_LENGTH,
} from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { isCalendarDay } from '@/features/cash-registers/utils/is-calendar-day';
import { isStoreReceiptUrl } from '@/features/cash-registers/utils/is-store-receipt-url';
import type { MediaItem } from '@/features/global/types/media.types';
import { formatDateInTimeZone } from '@/features/global/utils/time-zone';
import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order';

import type { CashMovementCategory } from '@prisma/client';

/** Whether a number has at most two decimal places, tolerant of float rounding. */
function hasAtMostTwoDecimals(value: number | undefined): boolean {
  if (value === undefined) return true;
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

/** Empty or blank text becomes `null`: an optional field left empty. */
const emptyToNull = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? null : value);

/** An expense category but CLOSING_WITHDRAWAL (`STORE_EXPENSE_CATEGORIES`). */
const categoryField = yup
  .mixed<CashMovementCategory>()
  .oneOf([...STORE_EXPENSE_CATEGORIES], CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_CATEGORY_INVALID)
  .required('errors.required');

/** A single amount typed by hand: > 0, ≤ `ORDER_MAX_TOTAL`, two decimals (spec §3.2). */
const amountField = yup
  .number()
  .transform((value) => (Number.isNaN(value) ? undefined : value))
  .required('errors.required')
  .moreThan(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
  .max(ORDER_MAX_TOTAL, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
  .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, hasAtMostTwoDecimals);

/**
 * The Argentine day the expense counts in, `YYYY-MM-DD`: a day of the
 * calendar, and not after today in Argentina (Horacio, 2026-11-15). Both are
 * `YYYY-MM-DD`, so comparing the text compares the days.
 */
const spentAtField = yup
  .string()
  .trim()
  .required('errors.required')
  .test('calendar-day', CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_DATE_INVALID, (value) => !value || isCalendarDay(value))
  .test(
    'not-future',
    CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_DATE_FUTURE,
    (value) => !value || !isCalendarDay(value) || value <= formatDateInTimeZone(new Date()),
  );

const reasonField = yup
  .string()
  .trim()
  .min(1, 'errors.required')
  .max(500, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG)
  .required('errors.required');

const descriptionField = yup
  .string()
  .trim()
  .transform(emptyToNull)
  .max(STORE_EXPENSE_DESCRIPTION_MAX_LENGTH, CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_DESCRIPTION_TOO_LONG)
  .nullable()
  .default(null);

/**
 * Create Store Expense Schema
 *
 * Spec §4.15 `createStoreExpenseAction`: an expense paid outside any drawer.
 * `branchId` empty or missing means the whole store. `category` is an expense
 * category but `CLOSING_WITHDRAWAL`; `amount` is a single amount typed by
 * hand, so its ceiling is `ORDER_MAX_TOTAL`, not `CASH_AMOUNT_MAX` (§3.2).
 * `spentAt` is the Argentine day it counts in, not after today (the service
 * stores its first instant). `receiptUrl`, when given, must be a file of the `receipts` bucket
 * in this store's folder (`isStoreReceiptUrl`), which is where the dialog's
 * `MediaField` uploads it.
 */
export const createStoreExpenseSchema = yup.object({
  storeId: yup.string().trim().required('errors.required'),
  branchId: yup.string().trim().transform(emptyToNull).nullable().default(null),
  category: categoryField,
  amount: amountField,
  reason: reasonField,
  description: descriptionField,
  receiptUrl: yup
    .string()
    .trim()
    .transform(emptyToNull)
    .nullable()
    .default(null)
    .test('store-receipt', CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_RECEIPT_INVALID, function storeReceipt(value) {
      if (!value) return true;
      const storeId = (this.parent as { storeId?: string }).storeId;
      return Boolean(storeId) && isStoreReceiptUrl(value, storeId as string);
    }),
  spentAt: spentAtField,
});

export type CreateStoreExpenseSchemaInput = yup.InferType<typeof createStoreExpenseSchema>;

/**
 * The new-expense dialog's own fields (stage 18). The dialog turns the
 * branch's "Toda la tienda" option into `null`, takes the uploaded photo's URL
 * out of `receipt` and calls `createStoreExpenseAction`, which validates again
 * with the schema above. `receipt` is the `MediaField` value: the dialog
 * checks it is not still uploading.
 */
export const storeExpenseFormSchema = yup.object({
  branchId: yup.string().required('errors.required'),
  category: yup
    .string()
    .required('errors.required')
    .oneOf([...STORE_EXPENSE_CATEGORIES], CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_CATEGORY_INVALID),
  amount: amountField,
  spentAt: spentAtField,
  reason: reasonField,
  description: yup
    .string()
    .trim()
    .max(STORE_EXPENSE_DESCRIPTION_MAX_LENGTH, CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_DESCRIPTION_TOO_LONG)
    .default(''),
  receipt: yup.mixed<MediaItem[]>().default([]),
});

/** Void Store Expense Schema (spec §4.15 `voidStoreExpenseAction`): expenses are never edited, only voided with a reason. */
export const voidStoreExpenseSchema = yup.object({
  expenseId: yup.string().trim().required('errors.required'),
  reason: reasonField,
});

export type VoidStoreExpenseSchemaInput = yup.InferType<typeof voidStoreExpenseSchema>;

/** The void dialog's own field (stage 18): the dialog adds `expenseId` when it calls the action. */
export const voidStoreExpenseFormSchema = voidStoreExpenseSchema.pick(['reason']);
