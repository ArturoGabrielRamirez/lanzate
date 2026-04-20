import type { PosPermissionsSettingsRow, UpdatePosPermissionsSettingsInput } from '@/features/stores/types/pos-settings.types';
import { prisma } from '@/lib/prisma';

export async function updatePosPermissionsSettingsData(input: UpdatePosPermissionsSettingsInput): Promise<PosPermissionsSettingsRow> {
    const data = {
        customerRequirement: input.customerRequirement,
        allowPriceOverride: input.allowPriceOverride,
        allowCustomProducts: input.allowCustomProducts,
        allowCashierDiscounts: input.allowCashierDiscounts,
        maxDiscountPercent: input.maxDiscountPercent,
    };

    const settings = await prisma.storePosSettings.upsert({
        where: { storeId: input.storeId },
        create: { storeId: input.storeId, ...data },
        update: data,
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
