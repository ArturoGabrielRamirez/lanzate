"use client";

import { useTranslations } from "next-intl";

import { CollapsedSettingsCardSkeleton } from "@/features/stores/components/settings/collapsed-settings-card-skeleton";

export function PaymentsShippingSettingsSkeleton() {
  const t = useTranslations("store.settings.payments.globalSettings");

  return <CollapsedSettingsCardSkeleton tag={t("shipping.tag")} title={t("shipping.title")} description={t("shipping.description")} />;
}
