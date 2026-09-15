import { Activity, Building2, DollarSign, Package, XCircle } from "lucide-react";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { StatTile } from "@/features/global/components/stat-tile/stat-tile";
import { Text } from "@/features/global/components/typography/text/text";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { ProductPricingChangeBadge } from "@/features/products/components/admin-detail/product-pricing-change-badge";
import { ProductSalesChart } from "@/features/products/components/admin-detail/product-sales-chart";
import type { ProductPricingCardProps } from "@/features/products/types/components";
import { buildPlaceholderDays } from "@/features/products/utils";

export function ProductPricingCard({
  product,
  salesStats,
}: ProductPricingCardProps) {
  const { min, max } = product.priceRange;
  const isSinglePrice = min === max;
  const variantCount = product.variants.length;
  const chartData = salesStats?.days ?? buildPlaceholderDays();

  const branchNames = [
    ...new Set(product.variants.flatMap((v) => v.inventory.map((i) => i.branchName))),
  ];

  const priceValue =
    variantCount === 0
      ? "—"
      : isSinglePrice
        ? formatCurrency(min)
        : `${formatCurrency(min)} – ${formatCurrency(max)}`;

  const priceLabel =
    variantCount === 0 ? "Sin precio" : isSinglePrice ? "Precio · ARS" : "Rango · ARS";

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided className="group">
      <BaseCardHeader
        icon={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            <Activity className="size-4" />
          </span>
        }
        title={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            Resumen
          </span>
        }
        action={
          salesStats?.revenueChangePct != null ? (
            <ProductPricingChangeBadge pct={salesStats.revenueChangePct} />
          ) : undefined
        }
      />
      <BaseCardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Text size="2xs">Ventas últimos 7 días</Text>
          <ProductSalesChart data={chartData} />
        </div>

        <div className="grid grid-cols-2 gap-2 mt-2">
          <StatTile
            icon={<Package className="size-5" />}
            label="Stock total"
            value={product.totalStock}
            tooltip="Total de unidades disponibles en todas las sucursales"
            highlight
          />
          <StatTile
            icon={<Building2 className="size-5" />}
            label="Sucursales"
            value={product.branchCount}
            tooltip={
              branchNames.length === 0
                ? "Sin sucursales con stock registrado"
                : `Sucursales: ${branchNames.join(", ")}`
            }
          />
          <StatTile
            icon={<XCircle className="size-5" />}
            label="Sin stock"
            value={product.outOfStockVariantCount}
            tooltip="Variantes sin unidades disponibles"
          />
          <StatTile
            icon={<DollarSign className="size-5" />}
            label={priceLabel}
            value={priceValue}
            tooltip={
              variantCount === 0
                ? "Sin variantes con precio"
                : isSinglePrice
                  ? `Todas las variantes tienen el mismo precio: ${formatCurrency(min)}`
                  : `Rango de precios entre variantes: ${formatCurrency(min)} – ${formatCurrency(max)}`
            }
          />
        </div>
      </BaseCardContent>
    </BaseCard>
  );
}
