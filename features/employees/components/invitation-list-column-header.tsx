"use client";

import { useTranslations } from "next-intl";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Typography } from "@/features/global/components/typography/typography/typography";

export function InvitationListColumnHeader() {
  const t = useTranslations("store.employees.columns");

  return (
    <BaseSurface
      grainy
      rounded="md"
      variant="muted"
      className="hidden md:grid grid-cols-[2fr_1fr_100px] xl:grid-cols-[2fr_1fr_1fr_1fr_100px] items-center"
      padding="sm"
    >
      <Typography variant="muted" className="text-center">{t("email")}</Typography>
      <Typography variant="muted" className="text-center border-l border-border">{t("role")}</Typography>
      <Typography variant="muted" className="text-center border-l border-border hidden xl:block">{t("sent")}</Typography>
      <Typography variant="muted" className="text-center border-l border-border hidden xl:block">{t("expires")}</Typography>
      <Typography variant="muted" className="text-center border-l border-border">{t("actions")}</Typography>
    </BaseSurface>
  );
}
