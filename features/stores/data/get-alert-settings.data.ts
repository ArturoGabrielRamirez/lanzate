import type { AlertSettingsRow } from '@/features/stores/types/alert-settings.types';
import { prisma } from '@/lib/prisma';

export async function getAlertSettingsData(storeId: string): Promise<AlertSettingsRow> {
    const settings = await prisma.storeAlertSettings.upsert({
        where: { storeId },
        create: { storeId },
        update: {},
        select: {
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
        },
    });

    return settings;
}
