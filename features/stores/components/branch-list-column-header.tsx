"use client";

import { useTranslations } from "next-intl";

import { IndustrialTableHeader } from "@/features/global/components/industrial-table";
import { BRANCH_ROW_GRID_CLASSNAME } from "@/features/stores/constants";

export function BranchListColumnHeader() {
    const t = useTranslations("store.branches");

    return (
        <IndustrialTableHeader
            gridClassName={BRANCH_ROW_GRID_CLASSNAME}
            columns={[
                { key: "branch", label: t("colBranch") },
                { key: "address", label: t("colAddress") },
                { key: "contact", label: t("colContact") },
                { key: "schedule", label: t("colSchedule") },
                { key: "actions", label: t("colActions") },
            ]}
        />
    );
}
