import * as yup from 'yup';

import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order';
import { CHECKOUT_SETTINGS_ERROR_MESSAGES } from '@/features/stores/constants/messages';

export const updateCheckoutSettingsSchema = yup.object({
    storeId: yup.string().required(),
    multiplePaymentsEnabled: yup.boolean().required(),
    perBranchPaymentMethods: yup.boolean().required(),
    payLaterEnabled: yup.boolean().required(),
    reservationsEnabled: yup.boolean().required(),
    fiadoEnabled: yup.boolean().required(),
    allowGuestCheckout: yup.boolean().optional(),
    shippingFlatRate: yup.number().min(0).nullable().default(null),
    shippingFreeAbove: yup.number().min(0).nullable().default(null),
});

const toCents = (amount: number) => Math.round(amount * 100);

/**
 * Order limits (sales-bajo-checkout-unused-settings.md, M6): the minimum
 * (POS and online) and the online maximum, both in products amount after
 * discounts. Each one is optional (null = no limit), never above what an order
 * can hold (ORDER_MAX_TOTAL); the maximum is above 0 and strictly above the
 * minimum when both are set. Compared in cents, as the columns store them.
 */
export const orderLimitsSchema = yup
    .object({
        minimumOrderAmount: yup
            .number()
            .typeError(CHECKOUT_SETTINGS_ERROR_MESSAGES.INVALID_AMOUNT)
            .min(0, CHECKOUT_SETTINGS_ERROR_MESSAGES.INVALID_AMOUNT)
            .max(ORDER_MAX_TOTAL, CHECKOUT_SETTINGS_ERROR_MESSAGES.INVALID_AMOUNT)
            .nullable()
            .defined(),
        maximumOrderAmount: yup
            .number()
            .typeError(CHECKOUT_SETTINGS_ERROR_MESSAGES.INVALID_AMOUNT)
            .moreThan(0, CHECKOUT_SETTINGS_ERROR_MESSAGES.INVALID_AMOUNT)
            .max(ORDER_MAX_TOTAL, CHECKOUT_SETTINGS_ERROR_MESSAGES.INVALID_AMOUNT)
            .nullable()
            .defined(),
    })
    .test(
        'maximum-above-minimum',
        CHECKOUT_SETTINGS_ERROR_MESSAGES.MAXIMUM_NOT_ABOVE_MINIMUM,
        ({ minimumOrderAmount, maximumOrderAmount }) =>
            minimumOrderAmount == null
            || maximumOrderAmount == null
            || toCents(maximumOrderAmount) > toCents(minimumOrderAmount),
    );
