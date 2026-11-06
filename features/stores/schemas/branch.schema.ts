import * as yup from 'yup';

export const BRANCH_VALIDATION_KEYS = {
    NAME_REQUIRED: 'validation.branch.name.required',
    NAME_MIN: 'validation.branch.name.min',
    NAME_MAX: 'validation.branch.name.max',
    PHONE_MAX: 'validation.branch.phone.max',
    EMAIL_FORMAT: 'validation.branch.email.format',
    ADDRESS_MAX: 'validation.branch.address.max',
    FULFILLMENT_REQUIRED: 'validation.branch.fulfillment.required',
} as const;

export const branchBasicInfoSchema = yup.object({
    name: yup
        .string()
        .required(BRANCH_VALIDATION_KEYS.NAME_REQUIRED)
        .min(1, BRANCH_VALIDATION_KEYS.NAME_MIN)
        .max(100, BRANCH_VALIDATION_KEYS.NAME_MAX)
        .trim(),
    isMain: yup.boolean().default(false).required(),
});

export const branchContactSchema = yup.object({
    phone: yup
        .string()
        .max(20, BRANCH_VALIDATION_KEYS.PHONE_MAX)
        .nullable()
        .transform((value) => (value === '' ? null : value))
        .default(null),
    email: yup
        .string()
        .email(BRANCH_VALIDATION_KEYS.EMAIL_FORMAT)
        .nullable()
        .transform((value) => (value === '' ? null : value))
        .default(null),
});

export const branchAddressSchema = yup.object({
    address: yup
        .string()
        .max(200, BRANCH_VALIDATION_KEYS.ADDRESS_MAX)
        .nullable()
        .transform((value) => (value === '' ? null : value))
        .default(null),
});

// Every branch takes orders somehow (M25): pickup, delivery or both. Selling
// at the branch's own POS counter doesn't depend on either.
export const branchFulfillmentSchema = yup.object({
    supportsDelivery: yup.boolean().default(true),
    supportsPickup: yup.boolean().default(true),
    deliveryFlatRate: yup
        .number()
        .min(0)
        .nullable()
        .transform((value, original) => (original === '' || original === null ? null : value))
        .default(null),
    deliveryFreeAbove: yup
        .number()
        .min(0)
        .nullable()
        .transform((value, original) => (original === '' || original === null ? null : value))
        .default(null),
}).test('branch-fulfillment-required', BRANCH_VALIDATION_KEYS.FULFILLMENT_REQUIRED, function (value) {
    if (!value || value.supportsPickup !== false || value.supportsDelivery !== false) return true;
    return this.createError({ path: 'supportsPickup' });
});

/**
 * Inferred Types
 */
export type BranchBasicInfoInput = yup.InferType<typeof branchBasicInfoSchema>;
export type BranchContactInput = yup.InferType<typeof branchContactSchema>;
export type BranchAddressInput = yup.InferType<typeof branchAddressSchema>;
export type BranchFulfillmentInput = yup.InferType<typeof branchFulfillmentSchema>;
