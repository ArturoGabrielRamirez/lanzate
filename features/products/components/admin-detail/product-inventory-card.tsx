import { AlertTriangle, Building2, Package, XCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { StatTile } from "@/features/global/components/stat-tile/stat-tile";
import { INVENTORY_STATUS_MESSAGES } from "@/features/products/constants";
import type { ProductInventoryCardProps } from "@/features/products/types/components";

export async function ProductInventoryCard({ product }: ProductInventoryCardProps) {
  const t = await getTranslations('products.inventoryCard');
  const tStatus = await getTranslations();
  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<Package className="size-4" />}
        title={t('title')}
      />
      <BaseCardContent className="grid grid-cols-2 gap-2 grow">
        <StatTile
          icon={<Package className="size-7" />}
          label={product.hasTrackedStock && product.unlimitedVariantCount > 0 ? `${t('totalStock')} ${tStatus(INVENTORY_STATUS_MESSAGES.ALSO_UNLIMITED, { count: product.unlimitedVariantCount })}` : t('totalStock')}
          value={product.hasTrackedStock ? product.totalStock : tStatus(INVENTORY_STATUS_MESSAGES.UNLIMITED)}
          tooltip={t('totalStockTooltip')}
          highlight
        />
        <StatTile
          icon={<Building2 className="size-7" />}
          label={t('branches')}
          value={product.hasTrackedStock && product.storeBranchCount > 1 ? tStatus(INVENTORY_STATUS_MESSAGES.BRANCHES_OF, { count: product.branchCount, total: product.storeBranchCount }) : product.branchCount}
          tooltip={t('branchesTooltip')}
        />
        <StatTile
          icon={<AlertTriangle className="size-7" />}
          label={t('lowStock')}
          value={product.lowStockVariantCount}
          tooltip={t('lowStockTooltip')}
        />
        <StatTile
          icon={<XCircle className="size-7" />}
          label={t('noStock')}
          value={product.outOfStockVariantCount}
          tooltip={t('noStockTooltip')}
        />
      </BaseCardContent>
    </BaseCard>
  );
}
