"use client";

import { useTranslations } from "next-intl";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { cn } from "@/features/shadcn/utils/cn";

const columnLabelClassName =
    "py-2 px-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground text-center";

export function BranchListColumnHeader() {
    const t = useTranslations("store.branches");

    return (
        <>
            {false && (
                <BaseSurface
                    grainy
                    rounded="md"
                    variant="muted"
                    padding="sm"
                    className="hidden md:grid grid-cols-[2fr_1.5fr_1fr_1.5fr_160px] items-center"
                >
                    <Typography variant="muted">{t("colBranch")}</Typography>
                    <Typography variant="muted" className="border-l border-border text-center">{t("colAddress")}</Typography>
                    <Typography variant="muted" className="border-l border-border text-center">{t("colContact")}</Typography>
                    <Typography variant="muted" className="border-l border-border text-center">{t("colSchedule")}</Typography>
                    <Typography variant="muted" className="border-l border-border text-center">{t("colActions")}</Typography>
                </BaseSurface>
            )}
            <div className="hidden md:grid grid-cols-[2fr_1.5fr_1fr_1.5fr_160px] items-center border-b border-border">
                <span className={cn(columnLabelClassName, "text-left")}>{t("colBranch")}</span>
                <span className={cn(columnLabelClassName, "border-l border-border")}>{t("colAddress")}</span>
                <span className={cn(columnLabelClassName, "border-l border-border")}>{t("colContact")}</span>
                <span className={cn(columnLabelClassName, "border-l border-border")}>{t("colSchedule")}</span>
                <span className={cn(columnLabelClassName, "border-l border-border")}>{t("colActions")}</span>
            </div>
        </>
    );
}
