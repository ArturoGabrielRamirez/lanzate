"use client";

import { useTranslations } from "next-intl";

import { cn } from "@/features/shadcn/utils/cn";

const columnLabelClassName =
  "py-2 px-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground text-center";

export function InvitationListColumnHeader() {
  const t = useTranslations("store.employees.columns");

  return (
    <div className="hidden md:grid grid-cols-[2fr_1fr_100px] xl:grid-cols-[2fr_1fr_1fr_1fr_100px] items-center border-b border-border">
      <span className={cn(columnLabelClassName, "text-left")}>{t("email")}</span>
      <span className={cn(columnLabelClassName, "border-l border-border")}>{t("role")}</span>
      <span className={cn(columnLabelClassName, "border-l border-border hidden xl:block")}>{t("sent")}</span>
      <span className={cn(columnLabelClassName, "border-l border-border hidden xl:block")}>{t("expires")}</span>
      <span className={cn(columnLabelClassName, "border-l border-border")}>{t("actions")}</span>
    </div>
  );
}
