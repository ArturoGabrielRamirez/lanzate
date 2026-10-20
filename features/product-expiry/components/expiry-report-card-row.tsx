'use client';

import { Flag } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import { BaseCard, BaseCardContent, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { formatShortDate } from '@/features/global/utils/date-formatting';
import { ReportRowActions } from '@/features/product-expiry/components/report-row-actions';
import { BatchAdjustmentType } from '@/features/product-expiry/types';
import type { ReportBatchPricingContext, SerializableBatchAdjustmentWithContext } from '@/features/product-expiry/types';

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
 * reporter/date) are restated compactly in the header's `meta` slot on
 * mobile instead.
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
  const statusLabel = adjustment.status === 'PENDING' ? t('recentReports.statusPending') : t('recentReports.statusApproved');
  const statusVariant = adjustment.status === 'PENDING' ? 'warning' : 'success';

  return (
    <BaseCard
      variant="outline"
      rounded="none"
      hover="muted"
      layout="row"
      size="sm"
      divided
      padding="none"
      columnGap="none"
      className="border-0 shadow-none *:data-[slot=base-card-content]:border-l-0 md:grid! md:grid-cols-[2fr_1fr_1fr_1.5fr_160px] md:*:data-[slot=base-card-content]:border-l"
    >
      <BaseCardHeader
        icon={<Avatar shape="square" alt={adjustment.batch.product.name} fallback={<Flag className="h-4 w-4 text-muted-foreground" />} />}
        title={<span className="text-sm font-medium">{adjustment.batch.product.name}</span>}
        description={
          <span className="text-xs text-muted-foreground">
            {adjustment.batch.variant?.sku ?? adjustment.batch.batchCode ?? '—'} · {adjustment.batch.branch.name}
          </span>
        }
        meta={
          <div className="flex shrink-0 flex-col items-end gap-1 md:hidden">
            <Badge variant={statusVariant} size="sm">{statusLabel}</Badge>
            <span className="text-xs text-muted-foreground">{typeLabel[adjustment.type]}</span>
          </div>
        }
      />

      <BaseCardContent className="hidden md:flex items-center justify-center">
        <span className="text-xs text-muted-foreground">{typeLabel[adjustment.type]}</span>
      </BaseCardContent>

      <BaseCardContent className="hidden md:flex items-center justify-center">
        <Badge variant={statusVariant} size="sm">{statusLabel}</Badge>
      </BaseCardContent>

      <BaseCardContent className="hidden md:flex flex-col justify-center gap-0.5">
        <span className="text-xs text-muted-foreground">{reporterName}</span>
        <span className="text-[10px] text-muted-foreground/70">{formatShortDate(adjustment.createdAt)}</span>
      </BaseCardContent>

      <BaseCardFooter align="center" className="gap-1.5">
        <ReportRowActions adjustment={adjustment} batch={batchRef} subdomain={subdomain} isOwnerOrAdmin={isOwnerOrAdmin} />
      </BaseCardFooter>
    </BaseCard>
  );
}
