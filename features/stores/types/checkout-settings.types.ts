export interface CheckoutSettingsRow {
    id: string;
    storeId: string;
    multiplePaymentsEnabled: boolean;
    perBranchPaymentMethods: boolean;
    payLaterEnabled: boolean;
    reservationsEnabled: boolean;
    fiadoEnabled: boolean;
    minimumOrderAmount: number | null;
    shippingFlatRate: number | null;
    shippingFreeAbove: number | null;
    /** How long an unpaid online order holds its stock (block 3). */
    reservationMinutesMercadoPago: number;
    reservationHoursOther: number;
}

export interface UpdateCheckoutSettingsInput {
    storeId: string;
    multiplePaymentsEnabled: boolean;
    perBranchPaymentMethods: boolean;
    payLaterEnabled: boolean;
    reservationsEnabled: boolean;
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
    reservationsEnabled: boolean;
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

export interface UpdateReservationDeadlinesInput {
    storeId: string;
    reservationMinutesMercadoPago: number;
    reservationHoursOther: number;
}
