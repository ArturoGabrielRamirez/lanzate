"use client";

import { Palette, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import { EmptyState } from "@/features/global/components/empty-state/empty-state";
import type { EmptyThemesStateProps } from "@/features/stores/types/store-theme.types";

export function StoreThemeEmptyState({ onCreate }: EmptyThemesStateProps) {
  const t = useTranslations("store.appearance.themeEmpty");

  return (
    <EmptyState
      icon={<Palette className="h-4 w-4" />}
      title={t("title")}
      description={t("description")}
      action={
        <Button size="sm" variant="outline" onClick={onCreate}>
          <Plus className="size-3.5" />
          {t("create")}
        </Button>
      }
    />
  );
}
