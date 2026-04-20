import type { PosPermissionsSettingsRow } from '@/features/stores/types/pos-settings.types';
import { prisma } from '@/lib/prisma';

export async function getPosPermissionsSettingsData(storeId: string): Promise<PosPermissionsSettingsRow> {
    const settings = await prisma.storePosSettings.upsert({
        where: { storeId },
        create: { storeId },
        update: {},
        select: {
            id: true,
            storeId: true,
            customerRequirement: true,
            allowPriceOverride: true,
            allowCustomProducts: true,
            allowCashierDiscounts: true,
            maxDiscountPercent: true,
        },
    });

    return {
        ...settings,
        maxDiscountPercent: settings.maxDiscountPercent.toNumber(),
    };
}
