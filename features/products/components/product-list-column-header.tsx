"use client";

import { useTranslations } from "next-intl";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { cn } from "@/features/shadcn/utils/cn";

const columnLabelClassName =
    "py-2 px-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground text-center";

export function ProductListColumnHeader() {
    const t = useTranslations("products.list");

    return (
        <>
            {false && (
                <BaseSurface
                    grainy
                    rounded="md"
                    variant="muted"
                    className="hidden md:grid grid-cols-[2fr_1fr_1fr_120px] xl:grid-cols-[2fr_1fr_1fr_1.5fr_240px] items-center"
                    padding="sm"
                >
                    <Typography variant="muted" className="text-center">{t("columnProduct")}</Typography>
                    <Typography variant="muted" className="text-center border-l border-border">{t("columnStatus")}</Typography>
                    <Typography variant="muted" className="text-center border-l border-border">{t("columnStock")}</Typography>
                    <Typography variant="muted" className="text-center border-l border-border hidden xl:block">{t("columnSku")}</Typography>
                    <Typography variant="muted" className="text-center border-l border-border">{t("columnActions")}</Typography>
                </BaseSurface>
            )}
            <div className="hidden md:grid grid-cols-[2fr_1fr_1fr_120px] xl:grid-cols-[2fr_1fr_1fr_1.5fr_240px] items-center border-b border-border">
                <span className={cn(columnLabelClassName, "text-left")}>{t("columnProduct")}</span>
                <span className={cn(columnLabelClassName, "border-l border-border")}>{t("columnStatus")}</span>
                <span className={cn(columnLabelClassName, "border-l border-border")}>{t("columnStock")}</span>
                <span className={cn(columnLabelClassName, "border-l border-border hidden xl:block")}>{t("columnSku")}</span>
                <span className={cn(columnLabelClassName, "border-l border-border")}>{t("columnActions")}</span>
            </div>
        </>
    );
}
