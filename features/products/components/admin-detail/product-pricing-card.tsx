import { DollarSign } from "lucide-react";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Text } from "@/features/global/components/typography/text/text";
import { Typography } from "@/features/global/components/typography/typography/typography";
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

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<DollarSign className="h-4 w-4" />}
        title="Precios"
        action={
          salesStats?.revenueChangePct != null ? (
            <ProductPricingChangeBadge pct={salesStats.revenueChangePct} />
          ) : undefined
        }
      />
      <BaseCardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <Typography
            variant="h4"
            weight="bold"
            className="font-mono text-primary whitespace-nowrap"
          >
            {variantCount === 0
              ? "—"
              : isSinglePrice
                ? formatCurrency(min)
                : `${formatCurrency(min)} – ${formatCurrency(max)}`}
          </Typography>
          <Text size="2xs">
            {variantCount === 0
              ? "Sin variantes"
              : isSinglePrice
                ? `${variantCount} variante${variantCount > 1 ? "s" : ""} · ARS`
                : `Rango en ${variantCount} variantes · ARS`}
          </Text>
        </div>

        <ProductSalesChart data={chartData} />

        <Text size="2xs">Últimos 7 días</Text>
      </BaseCardContent>
    </BaseCard>
  );
}
