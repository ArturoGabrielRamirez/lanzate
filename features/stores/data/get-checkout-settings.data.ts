import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types';
import { prisma } from '@/lib/prisma';

export async function getCheckoutSettingsData(storeId: string): Promise<CheckoutSettingsRow> {
    const settings = await prisma.storeCheckoutSettings.upsert({
        where: { storeId },
        create: {
            storeId,
            multiplePaymentsEnabled: false,
            perBranchPaymentMethods: true,
            payLaterEnabled: true,
            fiadoEnabled: false,
            minimumOrderAmount: null,
            shippingFlatRate: null,
            shippingFreeAbove: null,
        },
        update: {},
        select: {
            id: true,
            storeId: true,
            multiplePaymentsEnabled: true,
            perBranchPaymentMethods: true,
            payLaterEnabled: true,
            fiadoEnabled: true,
            minimumOrderAmount: true,
            shippingFlatRate: true,
            shippingFreeAbove: true,
        },
    });

    return {
        ...settings,
        minimumOrderAmount: settings.minimumOrderAmount ? settings.minimumOrderAmount.toNumber() : null,
        shippingFlatRate: settings.shippingFlatRate ? settings.shippingFlatRate.toNumber() : null,
        shippingFreeAbove: settings.shippingFreeAbove ? settings.shippingFreeAbove.toNumber() : null,
    };
}
