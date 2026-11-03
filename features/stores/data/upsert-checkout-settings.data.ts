import type { CheckoutSettingsRow, UpdateCheckoutSettingsInput } from '@/features/stores/types/checkout-settings.types';
import { prisma } from '@/lib/prisma';

export async function upsertCheckoutSettingsData(
    input: UpdateCheckoutSettingsInput
): Promise<CheckoutSettingsRow> {
    const settings = await prisma.storeCheckoutSettings.upsert({
        where: { storeId: input.storeId },
        create: {
            storeId: input.storeId,
            multiplePaymentsEnabled: input.multiplePaymentsEnabled,
            perBranchPaymentMethods: input.perBranchPaymentMethods,
            payLaterEnabled: input.payLaterEnabled,
            reservationsEnabled: input.reservationsEnabled,
            fiadoEnabled: input.fiadoEnabled,
            minimumOrderAmount: input.minimumOrderAmount,
            shippingFlatRate: input.shippingFlatRate,
            shippingFreeAbove: input.shippingFreeAbove,
        },
        update: {
            multiplePaymentsEnabled: input.multiplePaymentsEnabled,
            perBranchPaymentMethods: input.perBranchPaymentMethods,
            payLaterEnabled: input.payLaterEnabled,
            reservationsEnabled: input.reservationsEnabled,
            fiadoEnabled: input.fiadoEnabled,
            minimumOrderAmount: input.minimumOrderAmount,
            shippingFlatRate: input.shippingFlatRate,
            shippingFreeAbove: input.shippingFreeAbove,
        },
        select: {
            id: true,
            storeId: true,
            multiplePaymentsEnabled: true,
            perBranchPaymentMethods: true,
            payLaterEnabled: true,
            reservationsEnabled: true,
            fiadoEnabled: true,
            minimumOrderAmount: true,
            shippingFlatRate: true,
            shippingFreeAbove: true,
            reservationMinutesMercadoPago: true,
            reservationHoursOther: true,
        },
    });

    return {
        ...settings,
        minimumOrderAmount: settings.minimumOrderAmount ? settings.minimumOrderAmount.toNumber() : null,
        shippingFlatRate: settings.shippingFlatRate ? settings.shippingFlatRate.toNumber() : null,
        shippingFreeAbove: settings.shippingFreeAbove ? settings.shippingFreeAbove.toNumber() : null,
    };
}
