"use client";

import {
  BaseCard,
  BaseCardExpandable,
} from "@/features/global/components/base-card";
import { ProductTimelineFull } from "@/features/products/components/admin-detail/product-timeline-full";
import { ProductTimelineHeader } from "@/features/products/components/admin-detail/product-timeline-header";
import type { ProductStatusTimelineProps } from "@/features/products/types/components";

export function ProductStatusTimeline({
  allItems,
  productStatus,
  variantCount,
  totalStock,
  statusLabel,
  statusBadgeVariant,
}: ProductStatusTimelineProps) {
  return (
    <BaseCard
      rounded="md"
      size="sm"
      padding="sm"
      grainy
      divided
      expandable
      defaultExpanded={false}
    >
      <ProductTimelineHeader
        allItems={allItems}
        statusLabel={statusLabel}
        statusBadgeVariant={statusBadgeVariant}
      />
      <BaseCardExpandable>
        <ProductTimelineFull
          allItems={allItems}
          productStatus={productStatus}
          variantCount={variantCount}
          totalStock={totalStock}
        />
      </BaseCardExpandable>
    </BaseCard>
  );
}
