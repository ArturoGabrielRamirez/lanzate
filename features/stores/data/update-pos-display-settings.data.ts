import type { PosDisplaySettingsRow, UpdatePosDisplaySettingsInput } from '@/features/stores/types/pos-settings.types';
import { prisma } from '@/lib/prisma';

export async function updatePosDisplaySettingsData(input: UpdatePosDisplaySettingsInput): Promise<PosDisplaySettingsRow> {
    const data = {
        showProductCost: input.showProductCost,
        roundTotals: input.roundTotals,
        askForOrderNotes: input.askForOrderNotes,
    };

    const settings = await prisma.storePosSettings.upsert({
        where: { storeId: input.storeId },
        create: { storeId: input.storeId, ...data },
        update: data,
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
