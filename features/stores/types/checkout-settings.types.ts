export interface CheckoutSettingsRow {
    id: string;
    storeId: string;
    multiplePaymentsEnabled: boolean;
    perBranchPaymentMethods: boolean;
    payLaterEnabled: boolean;
    reservationsEnabled: boolean;
    fiadoEnabled: boolean;
    /** Buyers can order in the online store without an account (default on). */
    allowGuestCheckout: boolean;
    minimumOrderAmount: number | null;
    /** Online orders only: products amount (after discounts) an order can't exceed. */
    maximumOrderAmount: number | null;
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
    /** Written only when given, so a card that doesn't show it never overwrites it. */
    allowGuestCheckout?: boolean;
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
    allowGuestCheckout: boolean;
}

export interface UpdateShippingCheckoutSettingsInput {
    storeId: string;
    shippingFlatRate: number | null;
    shippingFreeAbove: number | null;
}

/**
 * Order limits: only the fields given change; the other keeps its saved value
 * and the pair is checked together (minimum < maximum).
 */
export interface UpdateOrderLimitsCheckoutSettingsInput {
    storeId: string;
    minimumOrderAmount?: number | null;
    maximumOrderAmount?: number | null;
}

export interface OrderLimits {
    minimumOrderAmount: number | null;
    maximumOrderAmount: number | null;
}

export interface UpdateReservationDeadlinesInput {
    storeId: string;
    reservationMinutesMercadoPago: number;
    reservationHoursOther: number;
}
