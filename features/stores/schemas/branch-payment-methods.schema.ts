/**
 * Branch Payment Methods Validation Schema
 *
 * Yup validation schemas for branch payment method configuration.
 * Used by the update-branch-payment-methods server action.
 */

import { OrderPaymentMethod, SurchargeType } from '@prisma/client';
import * as yup from 'yup';

import { MAX_SURCHARGE_PERCENTAGE, PAYMENT_METHOD_VALIDATION_KEYS } from '@/features/stores/constants/branch-payment-methods.constants';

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
        .when('surchargeType', {
            is: SurchargeType.PERCENTAGE,
            then: (schema) => schema.max(MAX_SURCHARGE_PERCENTAGE, PAYMENT_METHOD_VALIDATION_KEYS.SURCHARGE_VALUE_MAX_PERCENTAGE),
        })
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
    // Advanced fields (payment-methods-advanced spec)
    cardBrands: yup.array(yup.string()).nullable().optional(),
    qrImageUrl: yup
        .string()
        .url()
        .max(2048, PAYMENT_METHOD_VALIDATION_KEYS.QR_IMAGE_URL_MAX)
        .nullable()
        .optional(),
    posShowCollectionCard: yup
        .boolean()
        .required(PAYMENT_METHOD_VALIDATION_KEYS.POS_SHOW_COLLECTION_CARD_REQUIRED)
        .default(true),
    posShowShareButtons: yup
        .boolean()
        .required(PAYMENT_METHOD_VALIDATION_KEYS.POS_SHOW_SHARE_BUTTONS_REQUIRED)
        .default(true),
    posShowQr: yup
        .boolean()
        .required(PAYMENT_METHOD_VALIDATION_KEYS.POS_SHOW_QR_REQUIRED)
        .default(true),
    posShowBrands: yup
        .boolean()
        .required(PAYMENT_METHOD_VALIDATION_KEYS.POS_SHOW_BRANDS_REQUIRED)
        .default(true),
    showInStorefront: yup.boolean().optional().default(true),
});

export const updateBranchPaymentMethodsSchema = yup.object({
    branchId: yup.string().required(PAYMENT_METHOD_VALIDATION_KEYS.BRANCH_ID_REQUIRED),
    storeId: yup.string().required(PAYMENT_METHOD_VALIDATION_KEYS.STORE_ID_REQUIRED),
    methods: yup
        .array(branchPaymentMethodConfigSchema)
        .required(PAYMENT_METHOD_VALIDATION_KEYS.METHODS_REQUIRED)
        // The save matches rows by this key (M21) and the DB unique can't catch
        // repeats of a fixed method (customKey NULL), so reject them here
        .test('unique-methods', PAYMENT_METHOD_VALIDATION_KEYS.DUPLICATE_METHOD, (methods) => {
            const keys = (methods ?? []).map((config) => config.customKey ?? config.method);
            return new Set(keys).size === keys.length;
        }),
});

/**
 * Inferred Types
 */
export type BranchPaymentMethodConfigInput = yup.InferType<typeof branchPaymentMethodConfigSchema>;
export type UpdateBranchPaymentMethodsSchemaInput = yup.InferType<typeof updateBranchPaymentMethodsSchema>;
