import { CHECKOUT_SETTINGS_SELECT, formatCheckoutSettingsRow } from '@/features/stores/data/get-checkout-settings.data';
import type { CheckoutSettingsRow, UpdateCheckoutSettingsInput } from '@/features/stores/types/checkout-settings.types';
import { prisma } from '@/lib/prisma';

/**
 * Upsert Checkout Settings Data
 *
 * Writes the payment and shipping settings. The order limits (minimum and
 * maximum) are not written here: they are checked against each other under a
 * row lock in updateOrderLimitsCheckoutSettingsData, so saving another card
 * can never overwrite them with a value it read earlier.
 */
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
            ...(input.allowGuestCheckout !== undefined ? { allowGuestCheckout: input.allowGuestCheckout } : {}),
            shippingFlatRate: input.shippingFlatRate,
            shippingFreeAbove: input.shippingFreeAbove,
        },
        update: {
            multiplePaymentsEnabled: input.multiplePaymentsEnabled,
            perBranchPaymentMethods: input.perBranchPaymentMethods,
            payLaterEnabled: input.payLaterEnabled,
            reservationsEnabled: input.reservationsEnabled,
            fiadoEnabled: input.fiadoEnabled,
            ...(input.allowGuestCheckout !== undefined ? { allowGuestCheckout: input.allowGuestCheckout } : {}),
            shippingFlatRate: input.shippingFlatRate,
            shippingFreeAbove: input.shippingFreeAbove,
        },
        select: CHECKOUT_SETTINGS_SELECT,
    });

    return formatCheckoutSettingsRow(settings);
}
