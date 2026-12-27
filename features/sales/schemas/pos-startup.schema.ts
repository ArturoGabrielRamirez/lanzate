/**
 * POS Startup Schemas
 *
 * Validation for the POS startup action and the per-store data action. Both only read.
 */

import * as yup from 'yup'

import { localCashShiftReferenceSchema } from '@/features/cash-registers/schemas/offline-cash-shift-operation.schema'
import type { PosStoreSectionKey } from '@/features/sales/types/pos-startup.types'

export const POS_STORE_SECTION_KEYS = ['branches', 'cashShift', 'checkoutSettings', 'nextSaleNumber'] as const satisfies readonly PosStoreSectionKey[]

/** The parts `getPosStoreDataAction` accepts: the startup four plus `paymentMethods` (which needs `branchId`). */
export const POS_STORE_DATA_SECTION_KEYS = [...POS_STORE_SECTION_KEYS, 'paymentMethods'] as const satisfies readonly PosStoreSectionKey[]

// Device-local shift of the remembered store (cash registers stage 19). A reference that is not a
// valid uuid (garbage, empty string) becomes null instead of failing the whole startup.
const localShiftReferenceOrNull = yup
  .string()
  .nullable()
  .default(null)
  .transform((value) => (localCashShiftReferenceSchema.isValidSync(value) ? value : null))

export const getPosStartupSchema = yup.object({
  rememberedStoreId: yup.string().nullable().default(null),
  localShiftReference: localShiftReferenceOrNull,
})

export const getPosStoreDataSchema = yup.object({
  storeId: yup.string().required(),
  sections: yup
    .array()
    .of(yup.mixed<PosStoreSectionKey>().oneOf(POS_STORE_DATA_SECTION_KEYS).required())
    .min(1)
    .default([...POS_STORE_SECTION_KEYS]),
  localShiftReference: localShiftReferenceOrNull,
  // Branch of the `paymentMethods` part: required only when that part is asked for.
  branchId: yup
    .string()
    .nullable()
    .default(null)
    .when('sections', ([sections], schema) => (sections?.includes('paymentMethods') ? schema.required() : schema)),
})

export type GetPosStartupInput = yup.InferType<typeof getPosStartupSchema>
export type GetPosStoreDataInput = yup.InferType<typeof getPosStoreDataSchema>
