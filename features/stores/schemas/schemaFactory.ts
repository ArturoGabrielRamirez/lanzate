/**
 * Store Schema Factory Functions
 *
 * Validation schemas use i18n key strings as error messages.
 * Translation happens at the UI render boundary (InputField component),
 * not at schema creation time.
 *
 * Usage in Client Components:
 * ```tsx
 * import { createStoreSchema } from '@/features/stores/schemas/schemaFactory';
 *
 * const storeSchema = createStoreSchema();
 * ```
 */

import * as yup from 'yup';

import {
  branchBasicInfoSchema,
  branchContactSchema,
  branchAddressSchema,
  branchFulfillmentSchema,
} from '@/features/stores/schemas/branch.schema';
import { STORE_VALIDATION_KEYS, storeBasicInfoSchema } from '@/features/stores/schemas/store.schema';

// Composed from storeBasicInfoSchema (store.schema.ts) instead of
// redeclaring name/description/subdomain rules here — the exact "two
// independent Yup definitions that must be kept in sync by hand" trap
// already fixed once for auth (docs/account-store-branch-lifecycle.md §7,
// hallazgo #11) and once for branches (createBranchSchema below), now
// closed for store creation too (docs/store-create.md).
export const createStoreSchema = () => storeBasicInfoSchema;

/**
 * Inferred TypeScript types from factory schemas
 *
 * These types are automatically generated from the Yup schemas
 * and ensure type safety when using these schemas in forms
 * and server actions.
 *
 * Note: Since factories return schemas dynamically, we infer types
 * from a dummy translation function for type consistency.
 */
export type CreateStoreInput = yup.InferType<ReturnType<typeof createStoreSchema>>;

// Composed from the same per-step schemas branch.schema.ts exports for the
// create/edit-branch RHF wizard (name/isMain, contact, address, fulfillment),
// instead of redeclaring each field's rules a second time here. Previously
// this redefined every field from scratch with its own copy of the min/max
// rules and without the ''→null transforms the step schemas apply to
// phone/email/address — the exact "two independent Yup definitions that
// must be kept in sync by hand" trap already fixed once for auth
// (docs/account-store-branch-lifecycle.md §7, hallazgo #11).
export const createBranchSchema = () =>
  branchBasicInfoSchema
    .concat(branchContactSchema)
    .concat(branchAddressSchema)
    .concat(branchFulfillmentSchema)
    .concat(yup.object({ openingHours: yup.mixed().optional() }));

export type CreateBranchInput = yup.InferType<ReturnType<typeof createBranchSchema>>;

// Composed from storeBasicInfoSchema + the same branch.schema.ts fragments
// createBranchSchema uses, instead of redeclaring every field a third time.
export const createStoreMultiStepSchema = () =>
  storeBasicInfoSchema
    .concat(branchContactSchema)
    .concat(branchAddressSchema)
    .concat(yup.object({ openingHours: yup.mixed().optional() }))
    .concat(branchFulfillmentSchema)
    .concat(
      yup.object({
        // Media fields (optional — already uploaded before submission)
        logoUrl: yup.string().url().nullable().optional(),
        coverImage: yup.string().url().nullable().optional(),

        // Settings
        storefrontEnabled: yup.boolean().optional().default(true),
        taxRate: yup
          .number()
          .min(0, STORE_VALIDATION_KEYS.TAX_RATE_MIN)
          .max(100, STORE_VALIDATION_KEYS.TAX_RATE_MAX)
          .nullable()
          .optional()
          .default(null),
      })
    );

export type CreateStoreMultiStepInput = yup.InferType<ReturnType<typeof createStoreMultiStepSchema>>;

// Composed from branchContactSchema (same phone/email rules + ''→null
// transform createBranchSchema uses) instead of redeclaring them a third time.
export const createStoreContactSchema = () => branchContactSchema;

export type CreateStoreContactInput = yup.InferType<ReturnType<typeof createStoreContactSchema>>;
