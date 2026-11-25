"use client";

import { Banknote } from "lucide-react";
import { useTranslations } from "next-intl";

import { CollapsedSettingsCardSkeleton } from "@/features/stores/components/settings/collapsed-settings-card-skeleton";

export function PosCashSkeleton() {
  const t = useTranslations("store.cashRegisters.settings");

  return <CollapsedSettingsCardSkeleton title={t("title")} description={t("description")} icon={<Banknote />} />;
}
