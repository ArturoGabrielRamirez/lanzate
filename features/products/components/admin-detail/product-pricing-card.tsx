import { getTranslations } from "next-intl/server";

import { DetailHeroCard } from "@/features/global/components/detail-hero-card";
import { DetailsItem } from "@/features/global/components/details-card/details-item";
import { Text } from "@/features/global/components/typography/text/text";
import { ProductPricingChangeBadge } from "@/features/products/components/admin-detail/product-pricing-change-badge";
import { ProductSalesChart } from "@/features/products/components/admin-detail/product-sales-chart";
import type { ProductPricingCardProps } from "@/features/products/types/components";
import { buildPlaceholderDays } from "@/features/products/utils";
import { buildProductSalesRows } from "@/features/products/utils/build-product-sales-rows";

export async function ProductPricingCard({ salesStats }: ProductPricingCardProps) {
  const t = await getTranslations('products.pricingCard');
  const tRoot = await getTranslations();
  const chartData = salesStats?.days ?? buildPlaceholderDays();
  const salesRows = buildProductSalesRows(salesStats, (key, values) => tRoot(key as Parameters<typeof tRoot>[0], values));

  return (
    <DetailHeroCard
      title={t('title')}
      action={
        salesStats?.revenueChangePct != null ? (
          <ProductPricingChangeBadge pct={salesStats.revenueChangePct} />
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Text size="2xs">{t('salesLast7Days')}</Text>
          <ProductSalesChart data={chartData} />
        </div>

        {salesRows.length > 0 && (
          <div className="flex flex-col">
            {salesRows.map((row) => (
              <DetailsItem key={row.key} label={row.label} value={row.value} muted={row.muted} hideEditButton />
            ))}
          </div>
        )}
      </div>
    </DetailHeroCard>
  );
}
