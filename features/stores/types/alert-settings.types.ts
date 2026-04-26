export type AlertFormState = Omit<AlertSettingsRow, 'id' | 'storeId'>;

export interface AlertSettingsRow {
    id: string;
    storeId: string;
    alertsEnabled: boolean;
    newOrderEmailEnabled: boolean;
    newOrderEmail: string | null;
    lowStockEmailEnabled: boolean;
    lowStockEmail: string | null;
    lowStockThresholdOverride: number | null;
    dailySummaryEnabled: boolean;
    dailySummaryEmail: string | null;
    dailySummaryHour: number;
    weeklyReportEnabled: boolean;
    weeklyReportEmail: string | null;
    weeklyReportDay: number;
    orderCancelledEnabled: boolean;
    orderCancelledEmail: string | null;
}

export interface UpdateAlertSettingsInput {
    storeId: string;
    alertsEnabled: boolean;
    newOrderEmailEnabled: boolean;
    newOrderEmail: string | null;
    lowStockEmailEnabled: boolean;
    lowStockEmail: string | null;
    lowStockThresholdOverride: number | null;
    dailySummaryEnabled: boolean;
    dailySummaryEmail: string | null;
    dailySummaryHour: number;
    weeklyReportEnabled: boolean;
    weeklyReportEmail: string | null;
    weeklyReportDay: number;
    orderCancelledEnabled: boolean;
    orderCancelledEmail: string | null;
}
