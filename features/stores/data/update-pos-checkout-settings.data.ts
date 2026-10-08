import type { PosCheckoutSettingsRow, UpdatePosCheckoutSettingsInput } from '@/features/stores/types/pos-settings.types';
import { prisma } from '@/lib/prisma';

export async function updatePosCheckoutSettingsData(input: UpdatePosCheckoutSettingsInput): Promise<PosCheckoutSettingsRow> {
    const data = {
        defaultCheckoutMode: input.defaultCheckoutMode,
        depositDefaultPercent: input.depositDefaultPercent,
        quoteDefaultExpirationDays: input.quoteDefaultExpirationDays,
        defaultFulfillmentType: input.defaultFulfillmentType,
    };

    const settings = await prisma.storePosSettings.upsert({
        where: { storeId: input.storeId },
        create: { storeId: input.storeId, ...data },
        update: data,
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
