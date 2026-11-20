import * as yup from 'yup';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { createCashMovementSchema } from '@/features/cash-registers/schemas/cash-movement.schema';
import { closeCashShiftSchema } from '@/features/cash-registers/schemas/close-cash-shift.schema';
import { openCashShiftSchema } from '@/features/cash-registers/schemas/open-cash-shift.schema';

/** The device time of the operation: any instant `Date` can read (the service never lets it be later than now). */
const occurredAtSchema = yup
  .string()
  .trim()
  .required('errors.required')
  .test('instant', CASH_REGISTERS_ERROR_MESSAGES.INVALID_REFERENCE, (value) => !!value && !Number.isNaN(Date.parse(value)));

/** The shift a queued close or movement is about: its server id, or the reference of a shift opened offline. */
const offlineShiftRefSchema = yup
  .object({
    shiftId: yup.string().trim().nullable().default(null),
    clientReferenceId: yup.string().uuid(CASH_REGISTERS_ERROR_MESSAGES.INVALID_REFERENCE).nullable().default(null),
  })
  .test('one-reference', CASH_REGISTERS_ERROR_MESSAGES.INVALID_REFERENCE, (ref) => !!ref?.shiftId || !!ref?.clientReferenceId);

/**
 * Offline Cash Shift Operation Schemas
 *
 * Stage 19 (spec §4.16): the three operations the POS queues without
 * connection. Each one is the online action's schema plus what the queue
 * adds: the device time and, for an opening, the mandatory reference; for a
 * close or a movement, the shift by id or by the reference of its offline
 * opening (instead of `shiftId`). The names shown on the queue panel
 * (`registerName`, `branchName`) are stripped: the server never trusts them.
 */
export const offlineOpenCashShiftOperationSchema = openCashShiftSchema.shape({
  clientReferenceId: yup.string().uuid(CASH_REGISTERS_ERROR_MESSAGES.INVALID_REFERENCE).required('errors.required'),
  occurredAt: occurredAtSchema,
});

export const offlineCloseCashShiftOperationSchema = closeCashShiftSchema.omit(['shiftId']).shape({
  storeId: yup.string().trim().required('errors.required'),
  shift: offlineShiftRefSchema.required('errors.required'),
  occurredAt: occurredAtSchema,
});

export const offlineCashMovementOperationSchema = createCashMovementSchema.omit(['shiftId']).shape({
  storeId: yup.string().trim().required('errors.required'),
  shift: offlineShiftRefSchema.required('errors.required'),
  occurredAt: occurredAtSchema,
});

/**
 * Stage 19 correction (review 2, finding 1): the `clientReferenceId` of the
 * device-local shift the POS asks about when it loads its shift
 * (`getMyCashShiftAction`). Anything else is ignored, not an error.
 */
export const localCashShiftReferenceSchema = yup.string().uuid(CASH_REGISTERS_ERROR_MESSAGES.INVALID_REFERENCE).required('errors.required');
