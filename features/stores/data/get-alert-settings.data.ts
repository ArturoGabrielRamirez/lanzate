import type { AlertSettingsRow } from '@/features/stores/types/alert-settings.types';
import { prisma } from '@/lib/prisma';

const ALERT_SELECT = {
    id: true,
    storeId: true,
    alertsEnabled: true,
    newOrderEmailEnabled: true,
    newOrderEmail: true,
    lowStockEmailEnabled: true,
    lowStockEmail: true,
    lowStockThresholdOverride: true,
    dailySummaryEnabled: true,
    dailySummaryEmail: true,
    dailySummaryHour: true,
    weeklyReportEnabled: true,
    weeklyReportEmail: true,
    weeklyReportDay: true,
    orderCancelledEnabled: true,
    orderCancelledEmail: true,
    expiryAlertDaysThreshold: true,
} as const;

export async function getAlertSettingsData(storeId: string): Promise<AlertSettingsRow> {
    try {
        return await prisma.storeAlertSettings.upsert({
            where: { storeId },
            create: { storeId },
            update: {},
            select: ALERT_SELECT,
        });
    } catch {
        // P2002: concurrent request already created the row — read it back
        const existing = await prisma.storeAlertSettings.findUnique({ where: { storeId }, select: ALERT_SELECT });
        if (!existing) throw new Error(`Failed to get or create alert settings for store ${storeId}`);
        return existing;
    }
}
