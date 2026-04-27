import type { PosCheckoutSettingsRow } from '@/features/stores/types/pos-settings.types';
import { prisma } from '@/lib/prisma';

const POS_CHECKOUT_SELECT = {
    id: true, storeId: true, defaultCheckoutMode: true,
    depositDefaultPercent: true, quoteDefaultExpirationDays: true, defaultFulfillmentType: true,
} as const;

export async function getPosCheckoutSettingsData(storeId: string): Promise<PosCheckoutSettingsRow> {
    try {
        const s = await prisma.storePosSettings.upsert({ where: { storeId }, create: { storeId }, update: {}, select: POS_CHECKOUT_SELECT });
        return { ...s, depositDefaultPercent: s.depositDefaultPercent.toNumber() };
    } catch {
        const existing = await prisma.storePosSettings.findUnique({ where: { storeId }, select: POS_CHECKOUT_SELECT });
        if (!existing) throw new Error(`Failed to get or create POS checkout settings for store ${storeId}`);
        return { ...existing, depositDefaultPercent: existing.depositDefaultPercent.toNumber() };
    }
}
