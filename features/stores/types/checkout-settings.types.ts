export interface CheckoutSettingsRow {
    id: string;
    storeId: string;
    multiplePaymentsEnabled: boolean;
    perBranchPaymentMethods: boolean;
    payLaterEnabled: boolean;
    fiadoEnabled: boolean;
    minimumOrderAmount: number | null;
    shippingFlatRate: number | null;
    shippingFreeAbove: number | null;
}

export interface UpdateCheckoutSettingsInput {
    storeId: string;
    multiplePaymentsEnabled: boolean;
    perBranchPaymentMethods: boolean;
    payLaterEnabled: boolean;
    fiadoEnabled: boolean;
    minimumOrderAmount: number | null;
    shippingFlatRate: number | null;
    shippingFreeAbove: number | null;
}

export interface UpdatePaymentCheckoutSettingsInput {
    storeId: string;
    multiplePaymentsEnabled: boolean;
    perBranchPaymentMethods: boolean;
    payLaterEnabled: boolean;
    fiadoEnabled: boolean;
}

export interface UpdateShippingCheckoutSettingsInput {
    storeId: string;
    shippingFlatRate: number | null;
    shippingFreeAbove: number | null;
}

export interface UpdateMinimumOrderCheckoutSettingsInput {
    storeId: string;
    minimumOrderAmount: number | null;
}
