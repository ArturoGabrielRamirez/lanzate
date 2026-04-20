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
