import * as yup from 'yup';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order';

/** Whether a number has at most two decimal places, tolerant of float rounding. */
function hasAtMostTwoDecimals(value: number | undefined): boolean {
  if (value === undefined) return true;
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

/**
 * A single supplier-payment amount (assigned or paid): > 0, two decimals, at
 * most `ORDER_MAX_TOTAL` (spec §4.8, §3.2: one hand-typed operation, not a
 * sum-derived amount). Same messages as `cash-movement.schema.ts`.
 */
function supplierPaymentAmount() {
  return yup
    .number()
    .transform((value) => (Number.isNaN(value) ? undefined : value))
    .required('errors.required')
    .moreThan(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .max(ORDER_MAX_TOTAL, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, hasAtMostTwoDecimals);
}

function supplierPaymentName() {
  return yup.string().trim().min(1, 'errors.required').max(120, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).required('errors.required');
}

function optionalNote() {
  return yup.string().trim().max(500, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).optional();
}

/**
 * Assign Supplier Payment Schema (spec §4.8). `contributeNow` decides whether
 * the assigned money also enters the register with the assignment.
 */
export const assignSupplierPaymentSchema = yup.object({
  registerId: yup.string().trim().required('errors.required'),
  supplierName: supplierPaymentName(),
  assignedAmount: supplierPaymentAmount(),
  note: optionalNote(),
  contributeNow: yup.boolean().required('errors.required'),
});

export type AssignSupplierPaymentSchemaInput = yup.InferType<typeof assignSupplierPaymentSchema>;

/** Correct a pending supplier payment (spec §4.8): it never changes register. */
export const updateSupplierPaymentSchema = yup.object({
  supplierPaymentId: yup.string().trim().required('errors.required'),
  supplierName: supplierPaymentName(),
  assignedAmount: supplierPaymentAmount(),
  note: optionalNote(),
});

export type UpdateSupplierPaymentSchemaInput = yup.InferType<typeof updateSupplierPaymentSchema>;

/** Mark a pending supplier payment as paid (spec §4.8); an empty `reason` becomes `SUPPLIER_PAYMENT_PAID_REASON`. */
export const paySupplierPaymentSchema = yup.object({
  supplierPaymentId: yup.string().trim().required('errors.required'),
  paidAmount: supplierPaymentAmount(),
  reason: optionalNote(),
});

export type PaySupplierPaymentSchemaInput = yup.InferType<typeof paySupplierPaymentSchema>;

/** Cancel a pending supplier payment (spec §4.8): the reason is required. */
export const cancelSupplierPaymentSchema = yup.object({
  supplierPaymentId: yup.string().trim().required('errors.required'),
  reason: yup.string().trim().min(1, 'errors.required').max(500, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).required('errors.required'),
});

export type CancelSupplierPaymentSchemaInput = yup.InferType<typeof cancelSupplierPaymentSchema>;

/**
 * The fields of the dialogs (assign and correct share one). The dialog adds
 * `registerId` or `supplierPaymentId` when it calls the action, which
 * validates again with the schemas above.
 */
export const supplierPaymentFormSchema = yup.object({
  supplierName: supplierPaymentName(),
  assignedAmount: supplierPaymentAmount(),
  note: yup.string().trim().max(500, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).default(''),
  contributeNow: yup.boolean().default(false),
});

export const paySupplierPaymentFormSchema = yup.object({
  paidAmount: supplierPaymentAmount(),
  reason: yup.string().trim().max(500, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).default(''),
});

export const cancelSupplierPaymentFormSchema = yup.object({
  reason: yup.string().trim().min(1, 'errors.required').max(500, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).required('errors.required'),
});
