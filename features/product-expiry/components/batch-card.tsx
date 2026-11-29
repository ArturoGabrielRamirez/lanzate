"use client";

import { useTranslations } from "next-intl";

import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { StatusBadge } from "@/features/global/components/status-badge/status-badge";
import { formatNumber } from "@/features/global/utils/format-currency";
import { formatDisplayDate } from "@/features/global/utils/format-display-date";
import { BatchReportChip } from "@/features/product-expiry/components/batch-report-chip";
import { BatchReportHint } from "@/features/product-expiry/components/batch-report-hint";
import { BatchRowActions } from "@/features/product-expiry/components/batch-row-actions";
import { EXPIRY_DATE_TIME_ZONE } from "@/features/product-expiry/constants/defaults";
import { BATCH_PENDING_CREDIT_TONE, EXPIRY_STATUS_TONE } from "@/features/product-expiry/constants/expiry-status-tone.constants";
import type { BatchCardProps } from "@/features/product-expiry/types/batch-card.types";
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
    { key: "expiryDate", label: t("table.expiryDate"), value: formatDisplayDate(batch.expiryDate, EXPIRY_DATE_TIME_ZONE) },
    { key: "receivedAt", label: t("table.receivedAt"), value: formatDisplayDate(batch.receivedAt) },
  ];

  return (
    <BaseCard grainy rounded="md" layout="column" size="md" padding="none" divided={false}>
      <BaseCardHeader
        title={batch.product.name}
        description={batch.variant ? variantDisplaySku(batch.variant) : undefined}
        action={
          <div className="flex flex-col items-end gap-1">
            <StatusBadge tone={EXPIRY_STATUS_TONE[batch.expiryStatus]}>
              {t(`status.${batch.expiryStatus}` as Parameters<typeof t>[0])}
            </StatusBadge>
            {batch.holdStatus === "PENDING_CREDIT" && (
              <StatusBadge tone={BATCH_PENDING_CREDIT_TONE}>
                {t("status.PENDING_CREDIT")}
              </StatusBadge>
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
