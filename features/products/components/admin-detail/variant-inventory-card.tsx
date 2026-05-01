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
import { StatTile } from "@/features/global/components/stat-tile/stat-tile";
import { INVENTORY_STATUS_MESSAGES } from "@/features/products/constants";
import type { VariantInventoryCardProps } from "@/features/products/types/components";
import { getInventoryStatus } from "@/features/products/utils";

/**
 * VariantInventoryCard
 *
 * Mirrors ProductInventoryCard — 2×2 StatTile grid showing total stock,
 * branch count, low-stock branches, and out-of-stock branches.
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
        icon={<Warehouse className="h-4 w-4" />}
        title="Inventario"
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
            label="Stock total"
            value={variant.totalStock}
            tooltip="Total de unidades disponibles en todas las sucursales"
            highlight
          />
          <StatTile
            icon={<Building2 className="size-7" />}
            label="Sucursales"
            value={branchCount}
            tooltip="Sucursales con stock registrado para esta variante"
          />
          <StatTile
            icon={<AlertTriangle className="size-7" />}
            label="Stock bajo"
            value={lowStockBranches}
            tooltip="Sucursales con stock por debajo del umbral mínimo"
          />
          <StatTile
            icon={<XCircle className="size-7" />}
            label="Sin stock"
            value={outOfStockBranches}
            tooltip="Sucursales sin unidades disponibles"
          />
        </div>
      </BaseCardContent>
    </BaseCard>
  );
}
