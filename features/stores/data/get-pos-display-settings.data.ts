import type { PosDisplaySettingsRow } from '@/features/stores/types/pos-settings.types';
import { prisma } from '@/lib/prisma';

export async function getPosDisplaySettingsData(storeId: string): Promise<PosDisplaySettingsRow> {
    const settings = await prisma.storePosSettings.upsert({
        where: { storeId },
        create: { storeId },
        update: {},
        select: {
            id: true,
            storeId: true,
            showProductCost: true,
            roundTotals: true,
            askForOrderNotes: true,
        },
    });

    return settings;
}
