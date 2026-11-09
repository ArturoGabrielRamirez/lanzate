import { Prisma } from '@prisma/client';

import { CHECKOUT_SETTINGS_SELECT, formatCheckoutSettingsRow } from '@/features/stores/data/get-checkout-settings.data';
import { orderLimitsSchema } from '@/features/stores/schemas/checkout-settings.schema';
import type { CheckoutSettingsRow, UpdateOrderLimitsCheckoutSettingsInput } from '@/features/stores/types/checkout-settings.types';
import { prisma } from '@/lib/prisma';

/**
 * Update Order Limits Checkout Settings Data
 *
 * Saves the minimum and/or the online maximum order amount. Only the given
 * fields change; the pair is checked together (orderLimitsSchema: amounts in
 * range, maximum above the minimum) against what is saved right now, under a
 * row lock, so two people saving the minimum and the maximum at the same time
 * can't end up with a minimum at or above the maximum.
 *
 * The settings row must already exist (getCheckoutSettingsData creates it).
 * @throws ValidationError with a CHECKOUT_SETTINGS_ERROR_MESSAGES key
 */
export async function updateOrderLimitsCheckoutSettingsData(
    input: UpdateOrderLimitsCheckoutSettingsInput
): Promise<CheckoutSettingsRow> {
    return prisma.$transaction(async (tx) => {
        await tx.$executeRaw(Prisma.sql`SELECT 1 FROM store_checkout_settings WHERE store_id = ${input.storeId} FOR UPDATE`);
        const current = await tx.storeCheckoutSettings.findUniqueOrThrow({
            where: { storeId: input.storeId },
            select: { minimumOrderAmount: true, maximumOrderAmount: true },
        });

        const limits = await orderLimitsSchema.validate(
            {
                minimumOrderAmount: input.minimumOrderAmount !== undefined
                    ? input.minimumOrderAmount
                    : current.minimumOrderAmount?.toNumber() ?? null,
                maximumOrderAmount: input.maximumOrderAmount !== undefined
                    ? input.maximumOrderAmount
                    : current.maximumOrderAmount?.toNumber() ?? null,
            },
            { abortEarly: true, stripUnknown: true },
        );

        const settings = await tx.storeCheckoutSettings.update({
            where: { storeId: input.storeId },
            data: { minimumOrderAmount: limits.minimumOrderAmount, maximumOrderAmount: limits.maximumOrderAmount },
            select: CHECKOUT_SETTINGS_SELECT,
        });
        return formatCheckoutSettingsRow(settings);
    });
}
