import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

export const CHECKOUT_SETTINGS_SELECT = {
    id: true,
    storeId: true,
    multiplePaymentsEnabled: true,
    perBranchPaymentMethods: true,
    payLaterEnabled: true,
    reservationsEnabled: true,
    fiadoEnabled: true,
    allowGuestCheckout: true,
    minimumOrderAmount: true,
    maximumOrderAmount: true,
    shippingFlatRate: true,
    shippingFreeAbove: true,
    reservationMinutesMercadoPago: true,
    reservationHoursOther: true,
} as const;

type RawRow = Prisma.StoreCheckoutSettingsGetPayload<{ select: typeof CHECKOUT_SETTINGS_SELECT }>;

/** Decimal columns → numbers (shared with upsertCheckoutSettingsData and the order limits). */
export function formatCheckoutSettingsRow(row: RawRow): CheckoutSettingsRow {
    return {
        ...row,
        minimumOrderAmount: row.minimumOrderAmount ? row.minimumOrderAmount.toNumber() : null,
        maximumOrderAmount: row.maximumOrderAmount ? row.maximumOrderAmount.toNumber() : null,
        shippingFlatRate: row.shippingFlatRate ? row.shippingFlatRate.toNumber() : null,
        shippingFreeAbove: row.shippingFreeAbove ? row.shippingFreeAbove.toNumber() : null,
    };
}

export async function getCheckoutSettingsData(storeId: string): Promise<CheckoutSettingsRow> {
    try {
        const settings = await prisma.storeCheckoutSettings.upsert({
            where: { storeId },
            create: {
                storeId,
                multiplePaymentsEnabled: false,
                perBranchPaymentMethods: true,
                payLaterEnabled: true,
                reservationsEnabled: true,
                fiadoEnabled: false,
                minimumOrderAmount: null,
                shippingFlatRate: null,
                shippingFreeAbove: null,
            },
            update: {},
            select: CHECKOUT_SETTINGS_SELECT,
        });
        return formatCheckoutSettingsRow(settings);
    } catch {
        // P2002: concurrent request already created the row — read it back
        const existing = await prisma.storeCheckoutSettings.findUnique({ where: { storeId }, select: CHECKOUT_SETTINGS_SELECT });
        if (!existing) throw new Error(`Failed to get or create checkout settings for store ${storeId}`);
        return formatCheckoutSettingsRow(existing);
    }
}
