import * as yup from 'yup';

import {
  CASH_SHIFT_HISTORY_MAX_PAGE_SIZE,
  CASH_SHIFT_HISTORY_PAGE_SIZE,
  CASH_SHIFT_HISTORY_SEARCH_MAX_LENGTH,
} from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** An optional id filter: empty means "all". */
const optionalId = yup
  .string()
  .trim()
  .transform((value) => (value === '' ? null : value))
  .nullable()
  .default(null);

/** An optional Argentine day, `YYYY-MM-DD`: empty means "no bound". */
const optionalDay = yup
  .string()
  .trim()
  .transform((value) => (value === '' ? null : value))
  .nullable()
  .default(null)
  .matches(DATE_ONLY, { message: CASH_REGISTERS_ERROR_MESSAGES.INVALID_REFERENCE, excludeEmptyString: true });

/**
 * List Cash Shifts Schema
 *
 * The history's filters (spec §6.3): a free-text search (register, branch or
 * cashier name), branch, register, cashier, and the first and last closing day. `pageSize` is capped at the largest option of the paginator.
 */
export const listCashShiftsSchema = yup.object({
  storeId: yup.string().trim().required('errors.required'),
  search: yup.string().trim().max(CASH_SHIFT_HISTORY_SEARCH_MAX_LENGTH).default(''),
  branchId: optionalId,
  registerId: optionalId,
  cashierUserId: optionalId,
  from: optionalDay,
  to: optionalDay,
  page: yup.number().integer().min(1).default(1),
  pageSize: yup.number().integer().min(1).max(CASH_SHIFT_HISTORY_MAX_PAGE_SIZE).default(CASH_SHIFT_HISTORY_PAGE_SIZE),
});

export type ListCashShiftsSchemaInput = yup.InferType<typeof listCashShiftsSchema>;
