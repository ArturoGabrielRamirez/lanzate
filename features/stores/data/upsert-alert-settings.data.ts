import type { AlertSettingsRow, UpdateAlertSettingsInput } from '@/features/stores/types/alert-settings.types';
import { prisma } from '@/lib/prisma';

export async function upsertAlertSettingsData(input: UpdateAlertSettingsInput): Promise<AlertSettingsRow> {
    const data = {
        alertsEnabled: input.alertsEnabled,
        newOrderEmailEnabled: input.newOrderEmailEnabled,
        newOrderEmail: input.newOrderEmail,
        lowStockEmailEnabled: input.lowStockEmailEnabled,
        lowStockEmail: input.lowStockEmail,
        lowStockThresholdOverride: input.lowStockThresholdOverride,
        dailySummaryEnabled: input.dailySummaryEnabled,
        dailySummaryEmail: input.dailySummaryEmail,
        dailySummaryHour: input.dailySummaryHour,
        weeklyReportEnabled: input.weeklyReportEnabled,
        weeklyReportEmail: input.weeklyReportEmail,
        weeklyReportDay: input.weeklyReportDay,
        orderCancelledEnabled: input.orderCancelledEnabled,
        orderCancelledEmail: input.orderCancelledEmail,
        expiryAlertDaysThreshold: input.expiryAlertDaysThreshold,
    };

    const settings = await prisma.storeAlertSettings.upsert({
        where: { storeId: input.storeId },
        create: { storeId: input.storeId, ...data },
        update: data,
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
            expiryAlertDaysThreshold: true,
        },
    });

    return settings;
}
