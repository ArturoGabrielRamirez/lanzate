"use client";

import { useTranslations } from "next-intl";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { cn } from "@/features/shadcn/utils/cn";

const columnLabelClassName =
  "py-2 px-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground text-center";

export function EmployeeListColumnHeader() {
  const t = useTranslations("store.employees.columns");

  return (
    <>
      {false && (
        <BaseSurface
          grainy
          rounded="md"
          variant="muted"
          className="hidden md:grid grid-cols-[2fr_1fr_1fr_100px] xl:grid-cols-[2fr_1fr_1fr_1.5fr_100px] items-center"
          padding="sm"
        >
          <Typography variant="muted" className="text-center">{t("employee")}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t("role")}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t("status")}</Typography>
          <Typography variant="muted" className="text-center border-l border-border hidden xl:block">{t("hiredAt")}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t("actions")}</Typography>
        </BaseSurface>
      )}
      <div className="hidden md:grid grid-cols-[2fr_1fr_1fr_100px] xl:grid-cols-[2fr_1fr_1fr_1.5fr_100px] items-center border-b border-border">
        <span className={cn(columnLabelClassName, "text-left")}>{t("employee")}</span>
        <span className={cn(columnLabelClassName, "border-l border-border")}>{t("role")}</span>
        <span className={cn(columnLabelClassName, "border-l border-border")}>{t("status")}</span>
        <span className={cn(columnLabelClassName, "border-l border-border hidden xl:block")}>{t("hiredAt")}</span>
        <span className={cn(columnLabelClassName, "border-l border-border")}>{t("actions")}</span>
      </div>
    </>
  );
}
