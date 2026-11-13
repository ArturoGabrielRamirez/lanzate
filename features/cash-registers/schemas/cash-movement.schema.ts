import { CashMovementCategory, CashMovementType } from '@prisma/client';
import * as yup from 'yup';

import {
  CASH_MOVEMENT_CATEGORIES_BY_TYPE,
  SUPPLIER_MOVEMENT_CATEGORIES,
} from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order';

/** Whether a number has at most two decimal places, tolerant of float rounding. */
function hasAtMostTwoDecimals(value: number | undefined): boolean {
  if (value === undefined) return true;
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

/**
 * Whether `category` belongs to `type` (`CASH_MOVEMENT_CATEGORIES_BY_TYPE`) and
 * is not the closing withdrawal. Missing values pass: `required` reports them.
 * Shared by the action's schema and the POS dialog's, so they never drift.
 */
function isCategoryValidForType(type: CashMovementType | undefined, category: string | undefined): boolean {
  if (!type || !category) return true;
  if (category === CashMovementCategory.CLOSING_WITHDRAWAL) return false;
  return (CASH_MOVEMENT_CATEGORIES_BY_TYPE[type] ?? []).includes(category as CashMovementCategory);
}

/** Whether the supplier is given when the category asks for one (`SUPPLIER_MOVEMENT_CATEGORIES`). */
function hasSupplierNameIfRequired(category: string | undefined, supplierName: string | undefined): boolean {
  if (!SUPPLIER_MOVEMENT_CATEGORIES.includes(category as CashMovementCategory)) return true;
  return Boolean(supplierName?.trim());
}

/**
 * Create Cash Movement Schema
 *
 * Spec §4.7 "Registrar". `category` must be valid for `type`
 * (`CASH_MOVEMENT_CATEGORIES_BY_TYPE`) and is never `CLOSING_WITHDRAWAL` —
 * that one is only written by a close (`closeCashShiftService`), never
 * through this action. `supplierName` is required for `SUPPLIER_PAYMENT` and
 * `SUPPLIER_REFUND`, free text (autocompleted, §4.7).
 */
export const createCashMovementSchema = yup
  .object({
    shiftId: yup.string().trim().required('errors.required'),
    type: yup
      .mixed<CashMovementType>()
      .oneOf(Object.values(CashMovementType), CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_CATEGORY_INVALID)
      .required('errors.required'),
    category: yup
      .mixed<CashMovementCategory>()
      .oneOf(Object.values(CashMovementCategory), CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_CATEGORY_INVALID)
      .required('errors.required'),
    amount: yup
      .number()
      .transform((value) => (Number.isNaN(value) ? undefined : value))
      .required('errors.required')
      .moreThan(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
      .max(ORDER_MAX_TOTAL, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
      .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, hasAtMostTwoDecimals),
    reason: yup.string().trim().min(1, 'errors.required').max(500, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).required('errors.required'),
    supplierName: yup.string().trim().max(120, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).optional(),
  })
  .test('category-valid-for-type', CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_CATEGORY_INVALID, ({ type, category }) =>
    isCategoryValidForType(type, category),
  )
  .test('supplier-name-required', CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_NAME_REQUIRED, ({ category, supplierName }) =>
    hasSupplierNameIfRequired(category, supplierName),
  );

export type CreateCashMovementSchemaInput = yup.InferType<typeof createCashMovementSchema>;

/**
 * The POS movement dialog's own fields (stage 10, spec §6.1). The dialog adds
 * `shiftId` when it calls `createCashMovementAction`, which validates again
 * with the schema above. The category must belong to the type, and the
 * supplier is required for the two supplier categories, both shown on the
 * field that is wrong (not as an object-level error).
 */
export const cashMovementFormSchema = yup.object({
  type: yup
    .mixed<CashMovementType>()
    .oneOf(Object.values(CashMovementType), CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_CATEGORY_INVALID)
    .required('errors.required'),
  category: yup
    .string()
    .required('errors.required')
    .test('category-valid-for-type', CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_CATEGORY_INVALID, function categoryValidForType(category) {
      return isCategoryValidForType((this.parent as { type?: CashMovementType }).type, category);
    }),
  amount: yup
    .number()
    .transform((value) => (Number.isNaN(value) ? undefined : value))
    .required('errors.required')
    .moreThan(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .max(ORDER_MAX_TOTAL, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, hasAtMostTwoDecimals),
  reason: yup.string().trim().min(1, 'errors.required').max(500, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).required('errors.required'),
  supplierName: yup
    .string()
    .trim()
    .max(120, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG)
    .default('')
    .test('supplier-name-required', CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_NAME_REQUIRED, function supplierNameRequired(supplierName) {
      return hasSupplierNameIfRequired((this.parent as { category?: string }).category, supplierName);
    }),
});
