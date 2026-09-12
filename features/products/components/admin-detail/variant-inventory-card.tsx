"use client";

import {
  AlertTriangle,
  Building2,
  Package,
  Warehouse,
  XCircle,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Item } from "@/features/global/components/item/item";
import { StatTile } from "@/features/global/components/stat-tile/stat-tile";
import { Text } from "@/features/global/components/typography/text/text";
import { INVENTORY_STATUS_MESSAGES, VARIANT_DETAIL_MESSAGES } from "@/features/products/constants";
import type { VariantInventoryCardProps } from "@/features/products/types/components";
import { getInventoryStatus } from "@/features/products/utils";

/**
 * VariantInventoryCard
 *
 * 2×2 StatTile grid (total stock, branch count, low-stock/out-of-stock
 * branches) plus a per-branch breakdown of this variant's stock.
 */
export function VariantInventoryCard({ variant }: VariantInventoryCardProps) {
  const t = useTranslations();

  const inventoryStatus = getInventoryStatus(variant.totalStock);

  const statusBadgeVariant =
    inventoryStatus === "OUT_OF_STOCK"
      ? ("destructive" as const)
      : inventoryStatus === "LOW_STOCK"
        ? ("secondary" as const)
        : ("default" as const);

  const statusLabel = t(
    inventoryStatus === "OUT_OF_STOCK"
      ? INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK
      : inventoryStatus === "LOW_STOCK"
        ? INVENTORY_STATUS_MESSAGES.LOW_STOCK
        : INVENTORY_STATUS_MESSAGES.IN_STOCK,
  );

  const branchCount = variant.inventory.length;
  const lowStockBranches = variant.inventory.filter(
    (i) => getInventoryStatus(i.quantity) === "LOW_STOCK",
  ).length;
  const outOfStockBranches = variant.inventory.filter(
    (i) => getInventoryStatus(i.quantity) === "OUT_OF_STOCK",
  ).length;

  return (
    <BaseCard grainy divided rounded="md" size="sm" padding="none">
      <BaseCardHeader
        icon={<Warehouse className="size-4" />}
        title={t(VARIANT_DETAIL_MESSAGES.INVENTORY_TITLE)}
        action={
          <Badge
            variant={statusBadgeVariant}
            size="sm"
            pulse={inventoryStatus !== "IN_STOCK"}
          >
            {statusLabel}
          </Badge>
        }
      />

      <BaseCardContent className="flex flex-col gap-4 grow">
        <div className="grid grid-cols-2 gap-2">
          <StatTile
            icon={<Package className="size-7" />}
            label={t(VARIANT_DETAIL_MESSAGES.TOTAL_STOCK_LABEL)}
            value={variant.totalStock}
            tooltip={t(VARIANT_DETAIL_MESSAGES.TOTAL_STOCK_TOOLTIP)}
            highlight
          />
          <StatTile
            icon={<Building2 className="size-7" />}
            label={t(VARIANT_DETAIL_MESSAGES.BRANCHES_LABEL)}
            value={branchCount}
            tooltip={t(VARIANT_DETAIL_MESSAGES.BRANCHES_TOOLTIP)}
          />
          <StatTile
            icon={<AlertTriangle className="size-7" />}
            label={t(VARIANT_DETAIL_MESSAGES.LOW_STOCK_LABEL)}
            value={lowStockBranches}
            tooltip={t(VARIANT_DETAIL_MESSAGES.LOW_STOCK_TOOLTIP)}
          />
          <StatTile
            icon={<XCircle className="size-7" />}
            label={t(VARIANT_DETAIL_MESSAGES.OUT_OF_STOCK_LABEL)}
            value={outOfStockBranches}
            tooltip={t(VARIANT_DETAIL_MESSAGES.OUT_OF_STOCK_TOOLTIP)}
          />
        </div>

        {/* Desglose por sucursal */}
        {variant.inventory.length > 0 && (
          <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed">
            <Text size="2xs" className="text-muted-foreground">
              {t(VARIANT_DETAIL_MESSAGES.STOCK_BY_BRANCH_TITLE)}
            </Text>
            <div className="flex flex-col gap-1">
              {variant.inventory.map((inv) => (
                <Item
                  key={inv.branchId}
                  layout="horizontal"
                  variant="ghost"
                  padding="none"
                  className="px-2"
                  rounded="md"
                  label={
                    <div className="flex items-center gap-1.5">
                      <Text size="sm">{inv.branchName}</Text>
                      {inv.isMain && (
                        <Badge variant="outline" size="sm">
                          {t(VARIANT_DETAIL_MESSAGES.MAIN_BRANCH_BADGE)}
                        </Badge>
                      )}
                    </div>
                  }
                  suffix={
                    <div className="flex flex-col items-end">
                      <Text size="sm" className="font-semibold font-mono">
                        {inv.quantity} u.
                      </Text>
                      <Text size="2xs" className="text-muted-foreground">
                        {t(VARIANT_DETAIL_MESSAGES.LOW_STOCK_THRESHOLD, { threshold: inv.lowStockThreshold })}
                      </Text>
                    </div>
                  }
                />
              ))}
            </div>
          </div>
        )}
      </BaseCardContent>
    </BaseCard>
  );
}
