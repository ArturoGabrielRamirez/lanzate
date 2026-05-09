/**
 * Branch Payment Methods Validation Schema
 *
 * Yup validation schemas for branch payment method configuration.
 * Used by the update-branch-payment-methods server action.
 */

import { OrderPaymentMethod, SurchargeType } from '@prisma/client';
import * as yup from 'yup';

import { PAYMENT_METHOD_VALIDATION_KEYS } from '@/features/stores/constants/branch-payment-methods.constants';

const ORDER_PAYMENT_METHOD_VALUES = Object.values(OrderPaymentMethod) as [string, ...string[]];
const SURCHARGE_TYPE_VALUES = Object.values(SurchargeType) as [string, ...string[]];

export const branchPaymentMethodConfigSchema = yup.object({
    method: yup
        .string()
        .oneOf(ORDER_PAYMENT_METHOD_VALUES, PAYMENT_METHOD_VALIDATION_KEYS.METHOD_INVALID)
        .required(PAYMENT_METHOD_VALIDATION_KEYS.METHOD_REQUIRED),
    customKey: yup
        .string()
        .nullable()
        .optional()
        .default(null),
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
    // Collection data fields — all optional, trimmed, with max-length constraints
    alias: yup.string().trim().max(60, PAYMENT_METHOD_VALIDATION_KEYS.ALIAS_MAX).nullable().optional(),
    cbu: yup.string().trim().max(22, PAYMENT_METHOD_VALIDATION_KEYS.CBU_MAX).nullable().optional(),
    bank: yup.string().trim().max(80, PAYMENT_METHOD_VALIDATION_KEYS.BANK_MAX).nullable().optional(),
    accountHolder: yup.string().trim().max(100, PAYMENT_METHOD_VALIDATION_KEYS.ACCOUNT_HOLDER_MAX).nullable().optional(),
    cuit: yup.string().trim().max(13, PAYMENT_METHOD_VALIDATION_KEYS.CUIT_MAX).nullable().optional(),
    aliasMp: yup.string().trim().max(60, PAYMENT_METHOD_VALIDATION_KEYS.ALIAS_MP_MAX).nullable().optional(),
    paymentLink: yup.string().trim().max(500, PAYMENT_METHOD_VALIDATION_KEYS.PAYMENT_LINK_MAX).nullable().optional(),
    internalNote: yup.string().trim().max(500, PAYMENT_METHOD_VALIDATION_KEYS.INTERNAL_NOTE_MAX).nullable().optional(),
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
