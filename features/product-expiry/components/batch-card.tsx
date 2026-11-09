"use client";

import { useTranslations } from "next-intl";

import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { formatShortDate } from "@/features/global/utils/date-formatting";
import { formatNumber } from "@/features/global/utils/format-currency";
import { BatchReportChip } from "@/features/product-expiry/components/batch-report-chip";
import { BatchReportHint } from "@/features/product-expiry/components/batch-report-hint";
import { BatchRowActions } from "@/features/product-expiry/components/batch-row-actions";
import { STATUS_BADGE_VARIANT } from "@/features/product-expiry/constants";
import type { BatchCardListProps, BatchCardProps } from "@/features/product-expiry/types/batch-card.types";
import { variantDisplaySku } from "@/features/products/utils/variant-display-sku";

/**
 * One batch as a card, for phones: the nine columns of the batches table do not fit on a narrow
 * screen, so the same data is laid out as the product and its status on top, the details in two
 * columns, and the batch actions at the bottom.
 */
export function BatchCard({ batch, storeId, subdomain, isOwnerOrAdmin }: BatchCardProps) {
  const t = useTranslations("store.productExpiry");

  const details: { key: string; label: string; value: string }[] = [
    { key: "branch", label: t("table.branch"), value: batch.branch.name },
    { key: "batchCode", label: t("table.batchCode"), value: batch.batchCode ?? "—" },
    { key: "quantity", label: t("table.quantity"), value: formatNumber(batch.quantity) },
    { key: "expiryDate", label: t("table.expiryDate"), value: formatShortDate(batch.expiryDate) },
    { key: "receivedAt", label: t("table.receivedAt"), value: formatShortDate(batch.receivedAt) },
  ];

  return (
    <BaseCard grainy rounded="md" layout="column" size="md" padding="none" divided={false}>
      <BaseCardHeader
        title={batch.product.name}
        description={batch.variant ? variantDisplaySku(batch.variant) : undefined}
        action={
          <div className="flex flex-col items-end gap-1">
            <Badge size="sm" variant={STATUS_BADGE_VARIANT[batch.expiryStatus]}>
              {t(`status.${batch.expiryStatus}` as Parameters<typeof t>[0])}
            </Badge>
            {batch.holdStatus === "PENDING_CREDIT" && (
              <Badge size="sm" variant="info">
                {t("status.PENDING_CREDIT")}
              </Badge>
            )}
            <BatchReportChip batch={batch} />
          </div>
        }
      />
      <BaseCardContent>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
          {details.map((detail) => (
            <div key={detail.key} className="flex min-w-0 flex-col">
              <dt className="text-xs text-muted-foreground">{detail.label}</dt>
              <dd className="truncate text-sm font-medium text-foreground">{detail.value}</dd>
            </div>
          ))}
        </dl>
      </BaseCardContent>
      <BaseCardContent className="empty:hidden">
        <BatchReportHint batch={batch} />
      </BaseCardContent>
      <BaseCardFooter align="end" className="border-t border-border pt-2 empty:hidden">
        <BatchRowActions batch={batch} storeId={storeId} subdomain={subdomain} isOwnerOrAdmin={isOwnerOrAdmin} />
      </BaseCardFooter>
    </BaseCard>
  );
}

/** The batches as a list of cards. */
export function BatchCardList({ batches, storeId, subdomain, isOwnerOrAdmin }: BatchCardListProps) {
  return (
    <div className="flex flex-col gap-3">
      {batches.map((batch) => (
        <BatchCard key={batch.id} batch={batch} storeId={storeId} subdomain={subdomain} isOwnerOrAdmin={isOwnerOrAdmin} />
      ))}
    </div>
  );
}
