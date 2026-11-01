"use client";

import { User } from "lucide-react";
import { useTranslations } from "next-intl";

import { CollapsedSettingsCardSkeleton } from "@/features/stores/components/settings/collapsed-settings-card-skeleton";

export function PosPermissionsSkeleton() {
  const t = useTranslations("store.settings.pos");

  return <CollapsedSettingsCardSkeleton title={t("permissions.title")} description={t("permissions.description")} icon={<User />} />;
}
