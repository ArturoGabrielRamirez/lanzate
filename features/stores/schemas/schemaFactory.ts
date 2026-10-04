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
} as const;

const BRANCH_VALIDATION_KEYS = {
  NAME_REQUIRED: 'validation.branch.name.required',
  NAME_MIN: 'validation.branch.name.min',
  NAME_MAX: 'validation.branch.name.max',
  PHONE_MAX: 'validation.branch.phone.max',
  EMAIL_FORMAT: 'validation.branch.email.format',
  ADDRESS_MAX: 'validation.branch.address.max',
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

export const createBranchSchema = () =>
  yup.object({
    name: yup
      .string()
      .required(BRANCH_VALIDATION_KEYS.NAME_REQUIRED)
      .min(1, BRANCH_VALIDATION_KEYS.NAME_MIN)
      .max(100, BRANCH_VALIDATION_KEYS.NAME_MAX)
      .trim(),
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
    isMain: yup.boolean().default(false),
    supportsDelivery: yup.boolean().optional().default(true),
    supportsPickup: yup.boolean().optional().default(true),
    deliveryFlatRate: yup.number().min(0).nullable().optional().default(null),
    deliveryFreeAbove: yup.number().min(0).nullable().optional().default(null),
  });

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
