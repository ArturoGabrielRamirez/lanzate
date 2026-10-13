import { getTranslations } from "next-intl/server";

import { BranchStockSummaryStats } from "@/features/stores/components/branch-stock-summary-stats";
import { getBranchStockSummaryAction } from "@/features/stores/actions/get-branch-stock-summary.action";
import type { BranchStockSummaryProps } from "@/features/stores/types";

export async function BranchStockSummary({ branchId, storeId, subdomain }: BranchStockSummaryProps) {
    const t = await getTranslations("store.branches.detail.stockSummary");

    const result = await getBranchStockSummaryAction(branchId, storeId);
    if (result.hasError || !result.payload) return null;

    return (
        <BranchStockSummaryStats
            {...result.payload}
            subdomain={subdomain}
            labels={{
                totalUnits: t("totalUnits"),
                distinctProducts: t("distinctProducts"),
                lowStockItems: t("lowStockItems"),
                outOfStockItems: t("outOfStockItems"),
            }}
        />
    );
}
