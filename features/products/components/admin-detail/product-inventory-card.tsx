import { AlertTriangle, Building2, Package, XCircle } from "lucide-react";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { StatTile } from "@/features/global/components/stat-tile/stat-tile";
import type { ProductInventoryCardProps } from "@/features/products/types/components";

export function ProductInventoryCard({ product }: ProductInventoryCardProps) {
  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<Package className="h-4 w-4" />}
        title="Inventario"
      />
      <BaseCardContent className="grid grid-cols-2 gap-2 grow">
        <StatTile
          icon={<Package className="size-7" />}
          label="Stock total"
          value={product.totalStock}
          tooltip="Total de unidades disponibles en todas las sucursales"
          highlight
        />
        <StatTile
          icon={<Building2 className="size-7" />}
          label="Sucursales"
          value={product.branchCount}
          tooltip="Número de sucursales con stock registrado"
        />
        <StatTile
          icon={<AlertTriangle className="size-7" />}
          label="Stock bajo"
          value={product.lowStockVariantCount}
          tooltip="Variantes con stock por debajo del umbral mínimo"
        />
        <StatTile
          icon={<XCircle className="size-7" />}
          label="Sin stock"
          value={product.outOfStockVariantCount}
          tooltip="Variantes sin unidades disponibles"
        />
      </BaseCardContent>
    </BaseCard>
  );
}
