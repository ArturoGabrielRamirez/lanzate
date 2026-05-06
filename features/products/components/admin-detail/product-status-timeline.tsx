"use client";

import { BaseCardExpandable } from "@/features/global/components/base-card";
import { TimelineCard } from "@/features/global/components/timeline";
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
  title,
}: ProductStatusTimelineProps) {
  return (
    <TimelineCard>
      <ProductTimelineHeader
        allItems={allItems}
        statusLabel={statusLabel}
        statusBadgeVariant={statusBadgeVariant}
        title={title}
      />
      <BaseCardExpandable>
        <ProductTimelineFull
          allItems={allItems}
          productStatus={productStatus}
          variantCount={variantCount}
          totalStock={totalStock}
        />
      </BaseCardExpandable>
    </TimelineCard>
  );
}
