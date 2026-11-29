'use client';


import { ChevronDown, ChevronUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import { DataTable } from '@/features/global/components/table';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import type { ColumnDef } from '@/features/global/types/data-table';
import { formatNumber } from '@/features/global/utils/format-currency';
import { formatDisplayDate } from '@/features/global/utils/format-display-date';
import { BatchCardList } from '@/features/product-expiry/components/batch-card-list';
import { BatchReportChip } from '@/features/product-expiry/components/batch-report-chip';
import { BatchRowActions } from '@/features/product-expiry/components/batch-row-actions';
import { EXPIRY_DATE_TIME_ZONE } from '@/features/product-expiry/constants/defaults';
import { BATCH_PENDING_CREDIT_TONE, EXPIRY_STATUS_TONE } from '@/features/product-expiry/constants/expiry-status-tone.constants';
import type { BatchTableProps, ProductBatchRow } from '@/features/product-expiry/types';
import { variantDisplaySku } from '@/features/products/utils/variant-display-sku';

export function BatchTable({
  batches,
  storeId,
  subdomain,
  isOwnerOrAdmin,
}: BatchTableProps) {
  const t = useTranslations('store.productExpiry');
  const isMobile = useIsMobile();
  const [showHistory, setShowHistory] = useState(false);

  const activeBatches = batches.filter((b) => b.quantity > 0);
  const closedBatches = batches.filter((b) => b.quantity === 0);

  const columns: ColumnDef<ProductBatchRow>[] = [
    {
      id: 'product',
      header: t('table.product'),
      accessor: (row) => row.product.name,
      sortable: true,
    },
    {
      id: 'variant',
      header: t('table.variant'),
      accessor: (row) => (row.variant ? variantDisplaySku(row.variant) : '—'),
    },
    {
      id: 'branch',
      header: t('table.branch'),
      accessor: (row) => row.branch.name,
    },
    {
      id: 'batchCode',
      header: t('table.batchCode'),
      accessor: (row) => row.batchCode ?? '—',
    },
    {
      id: 'quantity',
      header: t('table.quantity'),
      accessor: (row) => formatNumber(row.quantity),
    },
    {
      id: 'status',
      header: t('table.status'),
      accessor: (row) => row.expiryStatus,
      cell: (_value, row) => (
        <div className="flex flex-col gap-1">
          <StatusBadge tone={EXPIRY_STATUS_TONE[row.expiryStatus]}>
            {t(`status.${row.expiryStatus}` as Parameters<typeof t>[0])}
          </StatusBadge>
          {row.holdStatus === 'PENDING_CREDIT' && (
            <StatusBadge tone={BATCH_PENDING_CREDIT_TONE}>
              {t('status.PENDING_CREDIT')}
            </StatusBadge>
          )}
          <BatchReportChip batch={row} />
        </div>
      ),
    },
    {
      id: 'expiryDate',
      header: t('table.expiryDate'),
      accessor: (row) => row.expiryDate.toString(),
      cell: (_value, row) => (
        <span className="text-sm text-muted-foreground">
          {formatDisplayDate(row.expiryDate, EXPIRY_DATE_TIME_ZONE)}
        </span>
      ),
      sortable: true,
    },
    {
      id: 'receivedAt',
      header: t('table.receivedAt'),
      accessor: (row) => row.receivedAt.toString(),
      cell: (_value, row) => (
        <span className="text-sm text-muted-foreground">
          {formatDisplayDate(row.receivedAt)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: t('table.actions'),
      accessor: (row) => row.id,
      cell: (_value, row) => (
        <BatchRowActions
          batch={row}
          storeId={storeId}
          subdomain={subdomain}
          isOwnerOrAdmin={isOwnerOrAdmin}
        />
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {isMobile ? (
        // Nine columns do not fit on a phone: the same data as cards
        <BatchCardList batches={activeBatches} storeId={storeId} subdomain={subdomain} isOwnerOrAdmin={isOwnerOrAdmin} />
      ) : (
        <DataTable<ProductBatchRow>
          data={activeBatches}
          columns={columns}
          emptyMessage={t('emptyState.noResults')}
        />
      )}

      {closedBatches.length > 0 && (
        <div className="flex flex-col gap-2">
          <Button
            variant="ghost"
            size="xs"
            onClick={() => setShowHistory((v) => !v)}
            className="self-start text-muted-foreground!"
          >
            {showHistory ? (
              <>
                <ChevronUp className="size-3.5" />
                {t('table.hideHistory')}
              </>
            ) : (
              <>
                <ChevronDown className="size-3.5" />
                {t('table.showHistory', { count: closedBatches.length })}
              </>
            )}
          </Button>

          {showHistory && (
            <div className="opacity-60">
              <Typography as="p" variant="eyebrow" weight="medium" className="text-xs mb-2">
                {t('table.closedSection')}
              </Typography>
              {isMobile ? (
                <BatchCardList batches={closedBatches} storeId={storeId} subdomain={subdomain} isOwnerOrAdmin={isOwnerOrAdmin} />
              ) : (
                <DataTable<ProductBatchRow>
                  data={closedBatches}
                  columns={columns}
                  emptyMessage=""
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
