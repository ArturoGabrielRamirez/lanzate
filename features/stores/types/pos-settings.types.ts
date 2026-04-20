export interface PosSettingsRow {
    id: string;
    storeId: string;
    defaultCheckoutMode: string;
    depositDefaultPercent: number;
    quoteDefaultExpirationDays: number;
    defaultFulfillmentType: string;
    customerRequirement: string;
    allowPriceOverride: boolean;
    allowCustomProducts: boolean;
    allowCashierDiscounts: boolean;
    maxDiscountPercent: number;
    showProductCost: boolean;
    roundTotals: boolean;
    askForOrderNotes: boolean;
}

export interface UpdatePosSettingsInput {
    storeId: string;
    defaultCheckoutMode: string;
    depositDefaultPercent: number;
    quoteDefaultExpirationDays: number;
    defaultFulfillmentType: string;
    customerRequirement: string;
    allowPriceOverride: boolean;
    allowCustomProducts: boolean;
    allowCashierDiscounts: boolean;
    maxDiscountPercent: number;
    showProductCost: boolean;
    roundTotals: boolean;
    askForOrderNotes: boolean;
}

// Per-card types

export interface PosCheckoutSettingsRow {
    id: string;
    storeId: string;
    defaultCheckoutMode: string;
    depositDefaultPercent: number;
    quoteDefaultExpirationDays: number;
    defaultFulfillmentType: string;
}

export interface PosPermissionsSettingsRow {
    id: string;
    storeId: string;
    customerRequirement: string;
    allowPriceOverride: boolean;
    allowCustomProducts: boolean;
    allowCashierDiscounts: boolean;
    maxDiscountPercent: number;
}

export interface PosDisplaySettingsRow {
    id: string;
    storeId: string;
    showProductCost: boolean;
    roundTotals: boolean;
    askForOrderNotes: boolean;
}

export type UpdatePosCheckoutSettingsInput = Omit<PosCheckoutSettingsRow, 'id'>;
export type UpdatePosPermissionsSettingsInput = Omit<PosPermissionsSettingsRow, 'id'>;
export type UpdatePosDisplaySettingsInput = Omit<PosDisplaySettingsRow, 'id'>;

export type PosCheckoutFormState = Omit<PosCheckoutSettingsRow, 'id' | 'storeId'>;
export type PosPermissionsFormState = Omit<PosPermissionsSettingsRow, 'id' | 'storeId'>;
export type PosDisplayFormState = Omit<PosDisplaySettingsRow, 'id' | 'storeId'>;

export interface PosCardFetcherProps {
    storeId: string;
}
