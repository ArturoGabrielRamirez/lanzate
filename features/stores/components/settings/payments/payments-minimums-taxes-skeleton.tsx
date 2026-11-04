"use client";

import { HandCoins } from "lucide-react";
import { useTranslations } from "next-intl";

import { CollapsedSettingsCardSkeleton } from "@/features/stores/components/settings/collapsed-settings-card-skeleton";

export function PaymentsMinimumsTaxesSkeleton() {
  const t = useTranslations("store.settings.payments.globalSettings");

  return <CollapsedSettingsCardSkeleton title={t("orderLimits.title")} description={t("orderLimits.description")} icon={<HandCoins />} />;
}
