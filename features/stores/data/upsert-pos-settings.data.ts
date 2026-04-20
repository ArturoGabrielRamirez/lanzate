import type { PosSettingsRow, UpdatePosSettingsInput } from '@/features/stores/types/pos-settings.types';
import { prisma } from '@/lib/prisma';

export async function upsertPosSettingsData(input: UpdatePosSettingsInput): Promise<PosSettingsRow> {
    const settings = await prisma.storePosSettings.upsert({
        where: { storeId: input.storeId },
        create: {
            storeId: input.storeId,
            defaultCheckoutMode: input.defaultCheckoutMode,
            depositDefaultPercent: input.depositDefaultPercent,
            quoteDefaultExpirationDays: input.quoteDefaultExpirationDays,
            defaultFulfillmentType: input.defaultFulfillmentType,
            customerRequirement: input.customerRequirement,
            allowPriceOverride: input.allowPriceOverride,
            allowCustomProducts: input.allowCustomProducts,
            allowCashierDiscounts: input.allowCashierDiscounts,
            maxDiscountPercent: input.maxDiscountPercent,
            showProductCost: input.showProductCost,
            roundTotals: input.roundTotals,
            askForOrderNotes: input.askForOrderNotes,
        },
        update: {
            defaultCheckoutMode: input.defaultCheckoutMode,
            depositDefaultPercent: input.depositDefaultPercent,
            quoteDefaultExpirationDays: input.quoteDefaultExpirationDays,
            defaultFulfillmentType: input.defaultFulfillmentType,
            customerRequirement: input.customerRequirement,
            allowPriceOverride: input.allowPriceOverride,
            allowCustomProducts: input.allowCustomProducts,
            allowCashierDiscounts: input.allowCashierDiscounts,
            maxDiscountPercent: input.maxDiscountPercent,
            showProductCost: input.showProductCost,
            roundTotals: input.roundTotals,
            askForOrderNotes: input.askForOrderNotes,
        },
        select: {
            id: true,
            storeId: true,
            defaultCheckoutMode: true,
            depositDefaultPercent: true,
            quoteDefaultExpirationDays: true,
            defaultFulfillmentType: true,
            customerRequirement: true,
            allowPriceOverride: true,
            allowCustomProducts: true,
            allowCashierDiscounts: true,
            maxDiscountPercent: true,
            showProductCost: true,
            roundTotals: true,
            askForOrderNotes: true,
        },
    });

    return {
        ...settings,
        depositDefaultPercent: settings.depositDefaultPercent.toNumber(),
        maxDiscountPercent: settings.maxDiscountPercent.toNumber(),
    };
}
