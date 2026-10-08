"use client";

import { useTranslations } from "next-intl";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Typography } from "@/features/global/components/typography/typography/typography";

export function BranchListColumnHeader() {
    const t = useTranslations("store.branches");

    return (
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
    );
}
