import type { PosCheckoutSettingsRow } from '@/features/stores/types/pos-settings.types';
import { prisma } from '@/lib/prisma';

export async function getPosCheckoutSettingsData(storeId: string): Promise<PosCheckoutSettingsRow> {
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
        },
    });

    return {
        ...settings,
        depositDefaultPercent: settings.depositDefaultPercent.toNumber(),
    };
}
