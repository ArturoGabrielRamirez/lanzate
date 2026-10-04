import type { PosSettingsRow } from '@/features/stores/types/pos-settings.types';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

const POS_SELECT = {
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
} as const;

type RawPosRow = Prisma.StorePosSettingsGetPayload<{ select: typeof POS_SELECT }>;

function formatPosRow(row: RawPosRow): PosSettingsRow {
    return {
        ...row,
        depositDefaultPercent: row.depositDefaultPercent.toNumber(),
        maxDiscountPercent: row.maxDiscountPercent.toNumber(),
    };
}

export async function getPosSettingsData(storeId: string): Promise<PosSettingsRow> {
    try {
        const settings = await prisma.storePosSettings.upsert({
            where: { storeId },
            create: { storeId },
            update: {},
            select: POS_SELECT,
        });
        return formatPosRow(settings);
    } catch {
        // P2002: concurrent request already created the row — read it back
        const existing = await prisma.storePosSettings.findUnique({ where: { storeId }, select: POS_SELECT });
        if (!existing) throw new Error(`Failed to get or create POS settings for store ${storeId}`);
        return formatPosRow(existing);
    }
}
