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

import { RESERVED_SUBDOMAINS } from '@/features/subdomain/constants';
import {
  BRANCH_VALIDATION_KEYS,
  branchBasicInfoSchema,
  branchContactSchema,
  branchAddressSchema,
  branchFulfillmentSchema,
} from '@/features/stores/schemas/branch.schema';

const STORE_VALIDATION_KEYS = {
  NAME_REQUIRED: 'validation.store.name.required',
  NAME_MIN: 'validation.store.name.min',
  NAME_MAX: 'validation.store.name.max',
  DESCRIPTION_MAX: 'validation.store.description.max',
  SUBDOMAIN_REQUIRED: 'validation.store.subdomain.required',
  SUBDOMAIN_FORMAT: 'validation.store.subdomain.format',
  SUBDOMAIN_MIN: 'validation.store.subdomain.min',
  SUBDOMAIN_MAX: 'validation.store.subdomain.max',
  SUBDOMAIN_RESERVED: 'validation.store.subdomain.reserved',
  TAX_RATE_MIN: 'validation.store.taxRate.min',
  TAX_RATE_MAX: 'validation.store.taxRate.max',
} as const;

export const createStoreSchema = () =>
  yup.object({
    name: yup
      .string()
      .required(STORE_VALIDATION_KEYS.NAME_REQUIRED)
      .min(1, STORE_VALIDATION_KEYS.NAME_MIN)
      .max(100, STORE_VALIDATION_KEYS.NAME_MAX)
      .trim(),
    description: yup
      .string()
      .max(500, STORE_VALIDATION_KEYS.DESCRIPTION_MAX)
      .trim()
      .default(undefined),
    subdomain: yup
      .string()
      .required(STORE_VALIDATION_KEYS.SUBDOMAIN_REQUIRED)
      .lowercase()
      .matches(/^[a-z0-9-]+$/, STORE_VALIDATION_KEYS.SUBDOMAIN_FORMAT)
      .min(3, STORE_VALIDATION_KEYS.SUBDOMAIN_MIN)
      .max(63, STORE_VALIDATION_KEYS.SUBDOMAIN_MAX)
      .trim()
      .test(
        'not-reserved',
        STORE_VALIDATION_KEYS.SUBDOMAIN_RESERVED,
        (value) => !value || !RESERVED_SUBDOMAINS.includes(value)
      ),
  });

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

export const createStoreMultiStepSchema = () =>
  yup.object({
    // Store Info
    name: yup
      .string()
      .required(STORE_VALIDATION_KEYS.NAME_REQUIRED)
      .min(1, STORE_VALIDATION_KEYS.NAME_MIN)
      .max(100, STORE_VALIDATION_KEYS.NAME_MAX)
      .trim(),
    description: yup
      .string()
      .max(500, STORE_VALIDATION_KEYS.DESCRIPTION_MAX)
      .trim()
      .default(undefined),
    subdomain: yup
      .string()
      .required(STORE_VALIDATION_KEYS.SUBDOMAIN_REQUIRED)
      .lowercase()
      .matches(/^[a-z0-9-]+$/, STORE_VALIDATION_KEYS.SUBDOMAIN_FORMAT)
      .min(3, STORE_VALIDATION_KEYS.SUBDOMAIN_MIN)
      .max(63, STORE_VALIDATION_KEYS.SUBDOMAIN_MAX)
      .trim()
      .test(
        'not-reserved',
        STORE_VALIDATION_KEYS.SUBDOMAIN_RESERVED,
        (value) => !value || !RESERVED_SUBDOMAINS.includes(value)
      ),

    // Initial Branch Info
    phone: yup
      .string()
      .max(20, BRANCH_VALIDATION_KEYS.PHONE_MAX)
      .nullable()
      .default(null),
    email: yup
      .string()
      .email(BRANCH_VALIDATION_KEYS.EMAIL_FORMAT)
      .nullable()
      .default(null),
    address: yup
      .string()
      .max(200, BRANCH_VALIDATION_KEYS.ADDRESS_MAX)
      .nullable()
      .default(null),
    openingHours: yup.mixed().optional(),

    // Initial Branch Fulfillment
    supportsDelivery: yup.boolean().optional().default(true),
    supportsPickup: yup.boolean().optional().default(true),
    deliveryFlatRate: yup.number().min(0).nullable().optional().default(null),
    deliveryFreeAbove: yup.number().min(0).nullable().optional().default(null),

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
  });

export type CreateStoreMultiStepInput = yup.InferType<ReturnType<typeof createStoreMultiStepSchema>>;

export const createStoreContactSchema = () =>
  yup.object({
    phone: yup
      .string()
      .max(20, BRANCH_VALIDATION_KEYS.PHONE_MAX)
      .nullable()
      .default(null),
    email: yup
      .string()
      .email(BRANCH_VALIDATION_KEYS.EMAIL_FORMAT)
      .nullable()
      .default(null),
  });

export type CreateStoreContactInput = yup.InferType<ReturnType<typeof createStoreContactSchema>>;
