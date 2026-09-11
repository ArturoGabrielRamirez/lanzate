'use client';

import { useState } from 'react';

import { ChevronDown, ChevronUp } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import { DataTable } from '@/features/global/components/table';
import type { ColumnDef } from '@/features/global/types/data-table';
import { BatchRowActions } from '@/features/product-expiry/components/batch-row-actions';
import type { BatchTableProps, ExpiryStatus, ProductBatchRow } from '@/features/product-expiry/types';

function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

const STATUS_BADGE_VARIANT: Record<ExpiryStatus, 'danger' | 'warning' | 'success'> = {
  EXPIRED: 'danger',
  NEAR_EXPIRY: 'warning',
  OK: 'success',
};

export function BatchTable({
  batches,
  storeId,
  subdomain,
  isOwnerOrAdmin,
}: BatchTableProps) {
  const t = useTranslations('store.productExpiry');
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
      accessor: (row) => row.variant?.sku ?? '—',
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
      accessor: (row) => row.quantity.toLocaleString('es-AR'),
    },
    {
      id: 'status',
      header: t('table.status'),
      accessor: (row) => row.expiryStatus,
      cell: (_value, row) => (
        <div className="flex flex-col gap-1">
          <Badge size="sm" variant={STATUS_BADGE_VARIANT[row.expiryStatus]}>
            {t(`status.${row.expiryStatus}` as Parameters<typeof t>[0])}
          </Badge>
          {row.holdStatus === 'PENDING_CREDIT' && (
            <Badge size="sm" variant="info">
              {t('status.PENDING_CREDIT')}
            </Badge>
          )}
        </div>
      ),
    },
    {
      id: 'expiryDate',
      header: t('table.expiryDate'),
      accessor: (row) => row.expiryDate.toString(),
      cell: (_value, row) => (
        <span className="text-sm text-muted-foreground">
          {formatDate(row.expiryDate)}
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
          {formatDate(row.receivedAt)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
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
      <DataTable<ProductBatchRow>
        data={activeBatches}
        columns={columns}
        emptyMessage={t('emptyState.noResults')}
      />

      {closedBatches.length > 0 && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors self-start"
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
          </button>

          {showHistory && (
            <div className="opacity-60">
              <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">
                {t('table.closedSection')}
              </p>
              <DataTable<ProductBatchRow>
                data={closedBatches}
                columns={columns}
                emptyMessage=""
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
