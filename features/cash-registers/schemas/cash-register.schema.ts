import * as yup from 'yup';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';

/**
 * Cash Register Schemas
 *
 * Shape only (spec §4.2). The name-taken check, the plan limit and "last
 * active register" are real checks the services make inside their
 * transactions, under the branch's cash-registers advisory.
 */

const registerNameSchema = yup
  .string()
  .trim()
  .min(1, CASH_REGISTERS_ERROR_MESSAGES.REGISTER_NAME_INVALID)
  .max(60, CASH_REGISTERS_ERROR_MESSAGES.REGISTER_NAME_INVALID)
  .required('errors.required');

export const createCashRegisterSchema = yup.object({
  storeId: yup.string().trim().required('errors.required'),
  branchId: yup.string().trim().required('errors.required'),
  name: registerNameSchema,
});

export const renameCashRegisterSchema = yup.object({
  registerId: yup.string().trim().required('errors.required'),
  name: registerNameSchema,
});

export const archiveCashRegisterSchema = yup.object({
  registerId: yup.string().trim().required('errors.required'),
});

/**
 * The create/rename dialog's own fields (stage 6). The dialog adds `storeId`
 * or `registerId` when it calls the action, which validates again with the
 * schemas above.
 */
export const cashRegisterFormSchema = yup.object({
  branchId: yup.string().trim().required('errors.required'),
  name: registerNameSchema,
});

export type CreateCashRegisterSchemaInput = yup.InferType<typeof createCashRegisterSchema>;
export type RenameCashRegisterSchemaInput = yup.InferType<typeof renameCashRegisterSchema>;
export type ArchiveCashRegisterSchemaInput = yup.InferType<typeof archiveCashRegisterSchema>;
