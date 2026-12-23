import type { StoreSegmentConfig } from "@/features/stores/types/components";

export type { StoreSegmentConfig };

export function getStoreSegmentConfig(
  t: (key: string) => string
): Record<string, StoreSegmentConfig> {
  return {
    "": { title: t("myStore"), label: t("myStore") },
    products: { title: t("products"), label: t("products") },
    orders: { title: t("orders"), label: t("orders") },
    operations: { title: t("myStore"), label: t("myStore") },
    history: { title: t("history"), label: t("history") },
  };
}

export function getOperationsSubsectionConfig(
  t: (key: string) => string
): Record<string, StoreSegmentConfig> {
  return {
    branches:        { title: t("branches"),      label: t("branches") },
    employees:       { title: t("employees"),     label: t("employees") },
    "cash-registers": { title: t("cashRegisters"), label: t("cashRegisters") },
    "cash-shifts":   { title: t("cashShifts"),    label: t("cashShifts") },
    suppliers:       { title: t("suppliers"),     label: t("suppliers") },
    "purchase-orders": { title: t("purchaseOrders"), label: t("purchaseOrders") },
  };
}

export function getSettingsSubsectionConfig(
  t: (key: string) => string
): Record<string, StoreSegmentConfig> {
  return {
    general:    { title: t("settingsGeneral"),    label: t("settingsGeneral") },
    payments:   { title: t("settingsPayments"),   label: t("settingsPayments") },
    shipping:   { title: t("settingsShipping"),   label: t("settingsShipping") },
    pos:        { title: t("settingsPos"),        label: t("settingsPos") },
    alerts:     { title: t("settingsAlerts"),     label: t("settingsAlerts") },
    appearance: { title: t("settingsAppearance"), label: t("settingsAppearance") },
    legal:      { title: t("settingsLegal"),      label: t("settingsLegal") },
    danger:     { title: t("settingsDanger"),     label: t("settingsDanger") },
  };
}
