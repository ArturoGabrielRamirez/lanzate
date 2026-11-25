'use client';

import { Flag } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import { BaseCardContent, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { formatShortDate } from '@/features/global/utils/date-formatting';
import { ProductNotSellableBadge } from '@/features/product-expiry/components/product-not-sellable-badge';
import { ReportRowActions } from '@/features/product-expiry/components/report-row-actions';
import { EXPIRY_REPORT_ROW_GRID_CLASSNAME } from '@/features/product-expiry/constants';
import { BatchAdjustmentType } from '@/features/product-expiry/types';
import type { ReportBatchPricingContext, SerializableBatchAdjustmentWithContext } from '@/features/product-expiry/types';
import { reportStatusDisplay } from '@/features/product-expiry/utils/report-status';
import { variantDisplaySku } from '@/features/products/utils/variant-display-sku';

interface ExpiryReportCardRowProps {
  adjustment: SerializableBatchAdjustmentWithContext;
  subdomain: string;
  isOwnerOrAdmin: boolean;
}

/**
 * ExpiryReportCardRow - one row in /products/expiry/reports, following the
 * same BaseCard grid-row convention as BranchCardRow/ProductCardRow
 * (IndustrialTableShell + desktop grid-cols header + card rows), not a plain
 * <table>. No expand/collapse here — unlike those rows, there's no deeper
 * nested content to reveal; the hidden desktop columns (type/status/
 * reporter/date) are restated under the name on mobile, and the actions
 * collapse into a "⋯" menu (see ReportRowActions).
 */
export function ExpiryReportCardRow({ adjustment, subdomain, isOwnerOrAdmin }: ExpiryReportCardRowProps) {
  const t = useTranslations('store.productExpiry');

  const typeLabel: Record<BatchAdjustmentType, string> = {
    [BatchAdjustmentType.PERDIDA_TOTAL]: t('report.typePerdidaTotal'),
    [BatchAdjustmentType.RECLAMO_PROVEEDOR]: t('report.typeReclamoProveedor'),
    [BatchAdjustmentType.RENOVADO]: t('report.typeRenovado'),
    [BatchAdjustmentType.CARGA_ERRONEA]: t('report.typeCargaErronea'),
    [BatchAdjustmentType.CORRECCION_CANTIDAD]: t('report.typeCorreccionCantidad'),
  };

  const batchRef: ReportBatchPricingContext = {
    id: adjustment.batch.id,
    quantity: adjustment.batch.quantity,
    variant: adjustment.batch.variant
      ? { cost: adjustment.batch.variant.cost, price: adjustment.batch.variant.price }
      : null,
    product: {
      variants: adjustment.batch.product.variants.map((v) => ({ cost: v.cost, price: v.price })),
    },
  };

  const reporterName = adjustment.reportedBy.displayName ?? adjustment.reportedBy.username;
  const status = reportStatusDisplay(adjustment);
  const statusLabel = t(status.labelKey);
  const statusVariant = status.variant;

  return (
    <IndustrialTableRow gridClassName={EXPIRY_REPORT_ROW_GRID_CLASSNAME}>
      <BaseCardHeader
        icon={<Avatar shape="square" alt={adjustment.batch.product.name} fallback={<Flag className="h-4 w-4 text-muted-foreground" />} />}
        title={
          <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span className="min-w-0 truncate text-sm font-medium">{adjustment.batch.product.name}</span>
            <ProductNotSellableBadge status={adjustment.batch.product.status} />
          </span>
        }
        // The description is the only text block that gets the row's free width, so on a phone the
        // detail lives here in stacked lines (SKU · branch, then status and type) instead of a
        // third column squeezed between the text and the actions
        description={
          <span className="flex min-w-0 flex-col gap-1.5">
            <span className="truncate text-xs text-muted-foreground">
              {(adjustment.batch.variant ? variantDisplaySku(adjustment.batch.variant) : null) ?? adjustment.batch.batchCode ?? '—'} · {adjustment.batch.branch.name}
            </span>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 md:hidden">
              <Badge variant={statusVariant} size="sm">{statusLabel}</Badge>
              <span className="text-xs text-muted-foreground">{typeLabel[adjustment.type]}</span>
              <span className="text-[10px] text-muted-foreground/70">{reporterName} · {formatShortDate(adjustment.createdAt)}</span>
            </span>
          </span>
        }
      />

      <BaseCardContent className="hidden md:flex items-center justify-center">
        <span className="text-xs text-muted-foreground">{typeLabel[adjustment.type]}</span>
      </BaseCardContent>

      <BaseCardContent className="hidden md:flex items-center justify-center">
        <Badge variant={statusVariant} size="sm">{statusLabel}</Badge>
      </BaseCardContent>

      <BaseCardContent className="hidden md:flex flex-col items-center justify-center gap-0.5 text-center">
        <span className="text-xs text-muted-foreground">{reporterName}</span>
        <span className="text-[10px] text-muted-foreground/70">{formatShortDate(adjustment.createdAt)}</span>
      </BaseCardContent>

      <BaseCardFooter align="center" className="gap-1.5">
        <ReportRowActions adjustment={adjustment} batch={batchRef} subdomain={subdomain} isOwnerOrAdmin={isOwnerOrAdmin} />
      </BaseCardFooter>
    </IndustrialTableRow>
  );
}
