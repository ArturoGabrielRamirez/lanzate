"use client";

import { Truck } from "lucide-react";
import { useTranslations } from "next-intl";

import { CollapsedSettingsCardSkeleton } from "@/features/stores/components/settings/collapsed-settings-card-skeleton";

export function PaymentsShippingSettingsSkeleton() {
  const t = useTranslations("store.settings.payments.globalSettings");

  return <CollapsedSettingsCardSkeleton title={t("shipping.title")} description={t("shipping.description")} icon={<Truck />} />;
}
