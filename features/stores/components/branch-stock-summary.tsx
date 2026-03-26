import { AlertTriangle, Package, Store, XCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Item } from "@/features/global/components/item/item";
import { getBranchStockSummaryAction } from "@/features/stores/actions/get-branch-stock-summary.action";
import type { BranchStockSummaryProps } from "@/features/stores/types";

export async function BranchStockSummary({ branchId }: BranchStockSummaryProps) {
    const t = await getTranslations("store.branches.detail.stockSummary");

    const result = await getBranchStockSummaryAction(branchId);
    if (result.hasError || !result.payload) return null;

    const { totalUnits, distinctProducts, lowStockItems, outOfStockItems } = result.payload;

    const stats = [
        {
            key: "totalUnits",
            icon: <Package className="h-5 w-5" />,
            iconVariant: "primary" as const,
            value: totalUnits.toLocaleString(),
            label: t("totalUnits"),
        },
        {
            key: "distinctProducts",
            icon: <Store className="h-5 w-5" />,
            iconVariant: "secondary" as const,
            value: distinctProducts.toLocaleString(),
            label: t("distinctProducts"),
        },
        {
            key: "lowStockItems",
            icon: <AlertTriangle className="h-5 w-5" />,
            iconVariant: lowStockItems > 0 ? ("destructive" as const) : ("muted" as const),
            value: lowStockItems.toLocaleString(),
            label: t("lowStockItems"),
        },
        {
            key: "outOfStockItems",
            icon: <XCircle className="h-5 w-5" />,
            iconVariant: outOfStockItems > 0 ? ("destructive" as const) : ("muted" as const),
            value: outOfStockItems.toLocaleString(),
            label: t("outOfStockItems"),
        },
    ] as const;

    return (
        <section className="grid grid-cols-2 gap-3">
            {stats.map((stat) => (
                <Item
                    key={stat.key}
                    padding="md"
                    layout="vertical"
                    size="md"
                    rounded="md"
                    icon={stat.icon}
                    iconVariant={stat.iconVariant}
                    label={stat.value}
                    description={stat.label}
                />
            ))}
        </section>
    );
}
