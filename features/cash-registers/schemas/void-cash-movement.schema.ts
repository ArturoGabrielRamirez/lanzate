import * as yup from 'yup';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';

/** Void Cash Movement Schema (spec §4.7 "Anular"). */
export const voidCashMovementSchema = yup.object({
  movementId: yup.string().trim().required('errors.required'),
  reason: yup.string().trim().min(1, 'errors.required').max(500, CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG).required('errors.required'),
});

export type VoidCashMovementSchemaInput = yup.InferType<typeof voidCashMovementSchema>;

/** The void dialog's own field (stage 10): the dialog adds `movementId` when it calls the action. */
export const voidCashMovementFormSchema = voidCashMovementSchema.pick(['reason']);
