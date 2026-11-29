'use client';

import { Flag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { BaseCardContent, BaseCardExpandable, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { ExpandToggleButton } from '@/features/global/components/button/expand-toggle-button';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import { ROW_ACTION_BUTTON_SIZE, ROW_ACTION_BUTTON_VARIANT } from '@/features/global/constants/row-actions.constants';
import { formatDisplayDateTime } from '@/features/global/utils/format-display-date';
import { ExpiryReportDetail } from '@/features/product-expiry/components/expiry-report-detail';
import { ProductNotSellableBadge } from '@/features/product-expiry/components/product-not-sellable-badge';
import { ReportRowActionButtons } from '@/features/product-expiry/components/report-row-action-buttons';
import { EXPIRY_REPORT_ROW_GRID_CLASSNAME } from '@/features/product-expiry/constants';
import { useReportRowActions } from '@/features/product-expiry/hooks';
import { BatchAdjustmentType } from '@/features/product-expiry/types';
import type { ReportBatchPricingContext } from '@/features/product-expiry/types';
import type { ExpiryReportCardRowProps } from '@/features/product-expiry/types/expiry-reports-ui.types';
import { reportStatusDisplay } from '@/features/product-expiry/utils/report-status';
import { variantDisplaySku } from '@/features/products/utils/variant-display-sku';

/**
 * ExpiryReportCardRow - one row in /products/expiry/reports (IndustrialTableShell + desktop
 * grid-cols header + card rows). Product, type, status (StatusBadge, tone from the feature map),
 * who reported it and when, the row actions (RowActions) and the expand toggle, which opens the
 * reason and the rest of the report (ExpiryReportDetail). The hidden desktop columns
 * (type/status/reporter/date) are restated under the name on mobile.
 */
export function ExpiryReportCardRow({ adjustment, subdomain, isOwnerOrAdmin }: ExpiryReportCardRowProps) {
  const t = useTranslations('store.productExpiry');
  const [expanded, setExpanded] = useState(false);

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

  const reportActions = useReportRowActions({
    adjustment,
    batch: batchRef,
    subdomain,
  });
  const reporterName = adjustment.reportedBy.displayName ?? adjustment.reportedBy.username;
  const status = reportStatusDisplay(adjustment);
  const statusLabel = t(status.labelKey);
  const createdAt = formatDisplayDateTime(adjustment.createdAt);
  const canOpenView = !reportActions.isPending || isOwnerOrAdmin;

  return (
    <IndustrialTableRow
      gridClassName={EXPIRY_REPORT_ROW_GRID_CLASSNAME}
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
    >
      <BaseCardHeader
        icon={<Avatar shape="square" alt={adjustment.batch.product.name} fallback={<Flag className="h-4 w-4 text-muted-foreground" />} />}
        title={
          <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
            {canOpenView ? (
              <Button
                type="button"
                variant="link"
                size="xs"
                className="h-auto min-w-0 max-w-full justify-start truncate p-0 text-left font-medium text-foreground"
                onClick={(event) => {
                  event.stopPropagation();
                  reportActions.openView();
                }}
                data-row-interactive="true"
              >
                {adjustment.batch.product.name}
              </Button>
            ) : (
              <span className="min-w-0 truncate text-sm font-medium">{adjustment.batch.product.name}</span>
            )}
            <ProductNotSellableBadge status={adjustment.batch.product.status} />
          </span>
        }
        // The description is the only text block that gets the free width of the row, so on a phone
        // the detail lives here in stacked lines (SKU · branch, then status and type) instead of a
        // third column squeezed between the text and the actions
        description={
          <span className="flex min-w-0 flex-col gap-1.5">
            <span className="truncate text-xs text-muted-foreground">
              {(adjustment.batch.variant ? variantDisplaySku(adjustment.batch.variant) : null) ?? adjustment.batch.batchCode ?? '—'} · {adjustment.batch.branch.name}
            </span>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 md:hidden">
              <StatusBadge tone={status.tone} size="sm">{statusLabel}</StatusBadge>
              <span className="text-xs text-muted-foreground">{typeLabel[adjustment.type]}</span>
              <span className="text-[10px] text-muted-foreground/70">{reporterName} · {createdAt}</span>
            </span>
          </span>
        }
      />

      <BaseCardContent className="hidden md:flex items-center justify-center">
        <span className="text-xs text-muted-foreground">{typeLabel[adjustment.type]}</span>
      </BaseCardContent>

      <BaseCardContent className="hidden md:flex items-center justify-center">
        <StatusBadge tone={status.tone} size="sm">{statusLabel}</StatusBadge>
      </BaseCardContent>

      <BaseCardContent className="hidden md:flex flex-col items-center justify-center gap-0.5 text-center">
        <span className="text-xs text-muted-foreground">{reporterName}</span>
        <span className="text-[10px] text-muted-foreground/70">{createdAt}</span>
      </BaseCardContent>

      <BaseCardFooter align="center" className="gap-1.5">
        <ReportRowActionButtons
          adjustment={adjustment}
          batch={batchRef}
          subdomain={subdomain}
          isOwnerOrAdmin={isOwnerOrAdmin}
          isPending={reportActions.isPending}
          isRejected={reportActions.isRejected}
          openEdit={reportActions.openEdit}
          openView={reportActions.openView}
        />
        <ExpandToggleButton
          variant={ROW_ACTION_BUTTON_VARIANT}
          size={ROW_ACTION_BUTTON_SIZE}
          isExpanded={expanded}
          onToggle={(event) => {
            event.stopPropagation();
            setExpanded((value) => !value);
          }}
          aria-label={t(expanded ? 'reportsPage.collapseAria' : 'reportsPage.expandAria')}
          aria-controls={`report-${adjustment.id}`}
          data-row-interactive="true"
        />
      </BaseCardFooter>

      {reportActions.dialogs}

      <BaseCardExpandable id={`report-${adjustment.id}`}>
        <ExpiryReportDetail adjustment={adjustment} />
      </BaseCardExpandable>
    </IndustrialTableRow>
  );
}
