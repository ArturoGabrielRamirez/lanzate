/**
 * Branch Payment Methods Validation Schema
 *
 * Yup validation schemas for branch payment method configuration.
 * Used by the update-branch-payment-methods server action.
 */

import * as yup from 'yup';
import { OrderPaymentMethod, SurchargeType } from '@prisma/client';

const PAYMENT_METHOD_VALIDATION_KEYS = {
    METHOD_REQUIRED: 'validation.branchPaymentMethod.method.required',
    METHOD_INVALID: 'validation.branchPaymentMethod.method.invalid',
    IS_ENABLED_REQUIRED: 'validation.branchPaymentMethod.isEnabled.required',
    LABEL_MAX: 'validation.branchPaymentMethod.label.max',
    SURCHARGE_TYPE_INVALID: 'validation.branchPaymentMethod.surchargeType.invalid',
    SURCHARGE_VALUE_MIN: 'validation.branchPaymentMethod.surchargeValue.min',
    SURCHARGE_VALUE_REQUIRED: 'validation.branchPaymentMethod.surchargeValue.required',
    BRANCH_ID_REQUIRED: 'validation.branchPaymentMethod.branchId.required',
    STORE_ID_REQUIRED: 'validation.branchPaymentMethod.storeId.required',
    METHODS_REQUIRED: 'validation.branchPaymentMethod.methods.required',
} as const;

const ORDER_PAYMENT_METHOD_VALUES = Object.values(OrderPaymentMethod) as [string, ...string[]];
const SURCHARGE_TYPE_VALUES = Object.values(SurchargeType) as [string, ...string[]];

export const branchPaymentMethodConfigSchema = yup.object({
    method: yup
        .string()
        .oneOf(ORDER_PAYMENT_METHOD_VALUES, PAYMENT_METHOD_VALIDATION_KEYS.METHOD_INVALID)
        .required(PAYMENT_METHOD_VALIDATION_KEYS.METHOD_REQUIRED),
    isEnabled: yup
        .boolean()
        .required(PAYMENT_METHOD_VALIDATION_KEYS.IS_ENABLED_REQUIRED),
    label: yup
        .string()
        .max(50, PAYMENT_METHOD_VALIDATION_KEYS.LABEL_MAX)
        .trim()
        .optional(),
    surchargeType: yup
        .string()
        .oneOf(SURCHARGE_TYPE_VALUES, PAYMENT_METHOD_VALIDATION_KEYS.SURCHARGE_TYPE_INVALID)
        .required()
        .default('PERCENTAGE'),
    surchargeValue: yup
        .number()
        .min(0, PAYMENT_METHOD_VALIDATION_KEYS.SURCHARGE_VALUE_MIN)
        .required(PAYMENT_METHOD_VALIDATION_KEYS.SURCHARGE_VALUE_REQUIRED)
        .default(0),
});

export const updateBranchPaymentMethodsSchema = yup.object({
    branchId: yup.string().required(PAYMENT_METHOD_VALIDATION_KEYS.BRANCH_ID_REQUIRED),
    storeId: yup.string().required(PAYMENT_METHOD_VALIDATION_KEYS.STORE_ID_REQUIRED),
    methods: yup
        .array(branchPaymentMethodConfigSchema)
        .required(PAYMENT_METHOD_VALIDATION_KEYS.METHODS_REQUIRED),
});

/**
 * Inferred Types
 */
export type BranchPaymentMethodConfigInput = yup.InferType<typeof branchPaymentMethodConfigSchema>;
export type UpdateBranchPaymentMethodsSchemaInput = yup.InferType<typeof updateBranchPaymentMethodsSchema>;
