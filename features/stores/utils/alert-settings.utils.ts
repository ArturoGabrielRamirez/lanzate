import type { AlertFormState, AlertSettingsRow } from '@/features/stores/types/alert-settings.types';

export function toAlertFormState(s: AlertSettingsRow): AlertFormState {
    return {
        alertsEnabled: s.alertsEnabled,
        newOrderEmailEnabled: s.newOrderEmailEnabled,
        newOrderEmail: s.newOrderEmail,
        lowStockEmailEnabled: s.lowStockEmailEnabled,
        lowStockEmail: s.lowStockEmail,
        lowStockThresholdOverride: s.lowStockThresholdOverride,
        dailySummaryEnabled: s.dailySummaryEnabled,
        dailySummaryEmail: s.dailySummaryEmail,
        dailySummaryHour: s.dailySummaryHour,
        weeklyReportEnabled: s.weeklyReportEnabled,
        weeklyReportEmail: s.weeklyReportEmail,
        weeklyReportDay: s.weeklyReportDay,
        orderCancelledEnabled: s.orderCancelledEnabled,
        orderCancelledEmail: s.orderCancelledEmail,
        expiryAlertDaysThreshold: s.expiryAlertDaysThreshold,
    };
}

export function toEmailValue(val: string | null): string { return val ?? ''; }
export function parseEmail(val: string): string | null { return val.trim() === '' ? null : val.trim(); }

export function isAlertFormDirty(a: AlertFormState, b: AlertSettingsRow): boolean {
    return (
        a.alertsEnabled !== b.alertsEnabled ||
        a.newOrderEmailEnabled !== b.newOrderEmailEnabled ||
        a.newOrderEmail !== b.newOrderEmail ||
        a.lowStockEmailEnabled !== b.lowStockEmailEnabled ||
        a.lowStockEmail !== b.lowStockEmail ||
        a.lowStockThresholdOverride !== b.lowStockThresholdOverride ||
        a.dailySummaryEnabled !== b.dailySummaryEnabled ||
        a.dailySummaryEmail !== b.dailySummaryEmail ||
        a.dailySummaryHour !== b.dailySummaryHour ||
        a.weeklyReportEnabled !== b.weeklyReportEnabled ||
        a.weeklyReportEmail !== b.weeklyReportEmail ||
        a.weeklyReportDay !== b.weeklyReportDay ||
        a.orderCancelledEnabled !== b.orderCancelledEnabled ||
        a.orderCancelledEmail !== b.orderCancelledEmail ||
        a.expiryAlertDaysThreshold !== b.expiryAlertDaysThreshold
    );
}
