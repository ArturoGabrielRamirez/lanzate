import { Activity, Building2, DollarSign, Package, XCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";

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
import { INVENTORY_STATUS_MESSAGES } from "@/features/products/constants";
import type { ProductPricingCardProps } from "@/features/products/types/components";
import { buildPlaceholderDays } from "@/features/products/utils";

export async function ProductPricingCard({
  product,
  salesStats,
}: ProductPricingCardProps) {
  const t = await getTranslations('products.pricingCard');
  const tStatus = await getTranslations();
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
    variantCount === 0 ? t('noPrice') : isSinglePrice ? t('priceLabel') : t('priceRangeLabel');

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
            {t('title')}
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
          <Text size="2xs">{t('salesLast7Days')}</Text>
          <ProductSalesChart data={chartData} />
        </div>

        <div className="grid grid-cols-2 gap-2 mt-2">
          <StatTile
            icon={<Package className="size-5" />}
            label={product.hasTrackedStock && product.unlimitedVariantCount > 0 ? `${t('totalStock')} ${tStatus(INVENTORY_STATUS_MESSAGES.ALSO_UNLIMITED, { count: product.unlimitedVariantCount })}` : t('totalStock')}
            value={product.hasTrackedStock ? product.totalStock : tStatus(INVENTORY_STATUS_MESSAGES.UNLIMITED)}
            tooltip={t('totalStockTooltip')}
            highlight
          />
          <StatTile
            icon={<Building2 className="size-5" />}
            label={t('branches')}
            value={product.hasTrackedStock && product.storeBranchCount > 1 ? tStatus(INVENTORY_STATUS_MESSAGES.BRANCHES_OF, { count: product.branchCount, total: product.storeBranchCount }) : product.branchCount}
            tooltip={
              branchNames.length === 0
                ? t('branchesNoStock')
                : t('branchesWithList', { names: branchNames.join(', ') })
            }
          />
          <StatTile
            icon={<XCircle className="size-5" />}
            label={t('noStock')}
            value={product.outOfStockVariantCount}
            tooltip={t('noStockTooltip')}
          />
          <StatTile
            icon={<DollarSign className="size-5" />}
            label={priceLabel}
            value={priceValue}
            tooltip={
              variantCount === 0
                ? t('noVariantsPrice')
                : isSinglePrice
                  ? t('singlePriceTooltip', { price: formatCurrency(min) })
                  : t('priceRangeTooltip', { min: formatCurrency(min), max: formatCurrency(max) })
            }
          />
        </div>
      </BaseCardContent>
    </BaseCard>
  );
}
