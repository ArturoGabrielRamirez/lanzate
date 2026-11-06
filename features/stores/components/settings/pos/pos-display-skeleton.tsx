"use client";

import { MonitorSmartphone } from "lucide-react";
import { useTranslations } from "next-intl";

import { CollapsedSettingsCardSkeleton } from "@/features/stores/components/settings/collapsed-settings-card-skeleton";

export function PosDisplaySkeleton() {
  const t = useTranslations("store.settings.pos");

  return <CollapsedSettingsCardSkeleton title={t("display.title")} description={t("display.description")} icon={<MonitorSmartphone />} />;
}
