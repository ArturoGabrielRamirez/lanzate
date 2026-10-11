import { AlertTriangle, Package, Store, XCircle } from "lucide-react";
import Link from "next/link";

import { Item } from "@/features/global/components/item/item";
import type { BranchStockSummaryData } from "@/features/stores/types/branch-detail.types";

export interface BranchStockSummaryStatsLabels {
    totalUnits: string;
    distinctProducts: string;
    lowStockItems: string;
    outOfStockItems: string;
}

export interface BranchStockSummaryStatsProps extends BranchStockSummaryData {
    subdomain: string;
    labels: BranchStockSummaryStatsLabels;
}

/**
 * BranchStockSummaryStats
 *
 * Pure presentational grid shared by `BranchStockSummary` (server component,
 * used in the branch detail page) and `DeleteBranchDialog` (client component,
 * used in the archive-branch flow — docs/inventory-branch-archive.md
 * hallazgo 3). Extracted so the same four-stat visual can be reused from a
 * "use client" module: `BranchStockSummary` itself is an async Server
 * Component (fetches via `getTranslations`/the action directly) and can't be
 * imported into a client module, but this presentational piece has no
 * server-only or client-only dependencies, so each caller fetches its own
 * data/translations and passes them in as plain props.
 */
export function BranchStockSummaryStats({
    totalUnits,
    distinctProducts,
    lowStockItems,
    outOfStockItems,
    subdomain,
    labels,
}: BranchStockSummaryStatsProps) {
    const stats = [
        {
            key: "totalUnits",
            icon: <Package className="h-5 w-5" />,
            iconVariant: "primary" as const,
            value: totalUnits.toLocaleString(),
            label: labels.totalUnits,
        },
        {
            key: "distinctProducts",
            icon: <Store className="h-5 w-5" />,
            iconVariant: "secondary" as const,
            value: distinctProducts.toLocaleString(),
            label: labels.distinctProducts,
        },
        {
            key: "lowStockItems",
            icon: <AlertTriangle className="h-5 w-5" />,
            iconVariant: lowStockItems > 0 ? ("destructive" as const) : ("muted" as const),
            value: lowStockItems.toLocaleString(),
            label: labels.lowStockItems,
        },
        {
            key: "outOfStockItems",
            icon: <XCircle className="h-5 w-5" />,
            iconVariant: outOfStockItems > 0 ? ("destructive" as const) : ("muted" as const),
            value: outOfStockItems.toLocaleString(),
            label: labels.outOfStockItems,
        },
    ] as const;

    return (
        <section className="grid grid-cols-4 gap-3">
            {stats.map((stat) => {
                const item = (
                    <Item
                        key={stat.key}
                        padding="md"
                        grainy
                        layout="vertical"
                        size="md"
                        rounded="md"
                        icon={stat.icon}
                        iconVariant={stat.iconVariant}
                        label={stat.value}
                        description={stat.label}
                        className="w-full"
                    />
                );

                if (stat.key === "totalUnits") {
                    return (
                        <Link key={stat.key} href={`/stores/${subdomain}/products`} className="h-full flex w-full">
                            {item}
                        </Link>
                    );
                }

                return item;
            })}
        </section>
    );
}
