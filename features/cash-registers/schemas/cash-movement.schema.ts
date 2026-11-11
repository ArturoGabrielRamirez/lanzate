import { CashMovementCategory, CashMovementType } from '@prisma/client';
import * as yup from 'yup';

import { CASH_MOVEMENT_CATEGORIES_BY_TYPE } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order';

/** Whether a number has at most two decimal places, tolerant of float rounding. */
function hasAtMostTwoDecimals(value: number | undefined): boolean {
  if (value === undefined) return true;
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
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
  .test('category-valid-for-type', CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_CATEGORY_INVALID, function categoryValidForType({ type, category }) {
    if (!type || !category) return true;
    if (category === CashMovementCategory.CLOSING_WITHDRAWAL) return false;
    const allowed = CASH_MOVEMENT_CATEGORIES_BY_TYPE[type as CashMovementType] ?? [];
    return allowed.includes(category as CashMovementCategory);
  })
  .test('supplier-name-required', CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_NAME_REQUIRED, function supplierNameRequired({ category, supplierName }) {
    if (category !== CashMovementCategory.SUPPLIER_PAYMENT && category !== CashMovementCategory.SUPPLIER_REFUND) return true;
    return Boolean(supplierName?.trim());
  });

export type CreateCashMovementSchemaInput = yup.InferType<typeof createCashMovementSchema>;
