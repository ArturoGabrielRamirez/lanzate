import * as yup from 'yup';

export const updateCheckoutSettingsSchema = yup.object({
    storeId: yup.string().required(),
    multiplePaymentsEnabled: yup.boolean().required(),
    perBranchPaymentMethods: yup.boolean().required(),
    payLaterEnabled: yup.boolean().required(),
    reservationsEnabled: yup.boolean().required(),
    fiadoEnabled: yup.boolean().required(),
    minimumOrderAmount: yup.number().min(0).nullable().default(null),
    shippingFlatRate: yup.number().min(0).nullable().default(null),
    shippingFreeAbove: yup.number().min(0).nullable().default(null),
});
