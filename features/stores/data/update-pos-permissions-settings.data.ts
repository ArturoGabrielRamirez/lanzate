import type { PosPermissionsSettingsRow, UpdatePosPermissionsSettingsInput } from '@/features/stores/types/pos-settings.types';
import { prisma } from '@/lib/prisma';

export async function updatePosPermissionsSettingsData(input: UpdatePosPermissionsSettingsInput): Promise<PosPermissionsSettingsRow> {
    const data = {
        customerRequirement: input.customerRequirement,
    };

    const settings = await prisma.storePosSettings.upsert({
        where: { storeId: input.storeId },
        create: { storeId: input.storeId, ...data },
        update: data,
        select: {
            id: true,
            storeId: true,
            customerRequirement: true,
        },
    });

    return settings;
}