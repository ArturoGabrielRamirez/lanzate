import type { PosSettingsRow } from '@/features/stores/types/pos-settings.types';
import { prisma } from '@/lib/prisma';

export async function getPosSettingsData(storeId: string): Promise<PosSettingsRow> {
    const settings = await prisma.storePosSettings.upsert({
        where: { storeId },
        create: { storeId },
        update: {},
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
            notesRequirement: true,
        },
    });

    return {
        ...settings,
        depositDefaultPercent: settings.depositDefaultPercent.toNumber(),
        maxDiscountPercent: settings.maxDiscountPercent.toNumber(),
    };
}
