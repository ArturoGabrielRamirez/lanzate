"use client";

import { useTranslations } from "next-intl";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Typography } from "@/features/global/components/typography/typography/typography";

export function ProductListColumnHeader() {
    const t = useTranslations("products.list");

    return (
        <BaseSurface
            grainy
            rounded="md"
            variant="muted"
            className="hidden md:grid grid-cols-[2fr_1fr_1fr_1fr_80px] xl:grid-cols-[2fr_1fr_1fr_1fr_1.5fr_290px] items-center"
            padding="sm"
        >
            <Typography variant="muted" className="text-center">{t("columnProduct")}</Typography>
            <Typography variant="muted" className="text-center border-l border-border">{t("columnPrice")}</Typography>
            <Typography variant="muted" className="text-center border-l border-border">{t("columnStatus")}</Typography>
            <Typography variant="muted" className="text-center border-l border-border">{t("columnStock")}</Typography>
            <Typography variant="muted" className="text-center border-l border-border hidden xl:block">{t("columnSku")}</Typography>
            <Typography variant="muted" className="text-center border-l border-border">{t("columnActions")}</Typography>
        </BaseSurface>
    );
}
