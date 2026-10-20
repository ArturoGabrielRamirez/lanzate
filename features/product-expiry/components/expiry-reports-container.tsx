'use client';

import { FileX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useTransition } from 'react';

import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { ExpiryReportCardRow } from '@/features/product-expiry/components/expiry-report-card-row';
import { ExpiryReportsColumnHeader } from '@/features/product-expiry/components/expiry-reports-column-header';
import { BATCH_ADJUSTMENT_PAGE_SIZE } from '@/features/product-expiry/constants';
import type { SerializableBatchAdjustmentWithContext } from '@/features/product-expiry/types';
import { cn } from '@/features/shadcn/utils/cn';

interface ExpiryReportsContainerProps {
  adjustments: SerializableBatchAdjustmentWithContext[];
  total: number;
  subdomain: string;
  isOwnerOrAdmin: boolean;
}

/**
 * ExpiryReportsContainer - same shell/row convention as
 * BranchListContainer/ProductListContainer (IndustrialTableShell + column
 * header + BaseCard rows + ListPagination), simplified: no row/grid layout
 * toggle and no keyboard-nav shortcuts, since this page doesn't need them.
 */
export function ExpiryReportsContainer({ adjustments, total, subdomain, isOwnerOrAdmin }: ExpiryReportsContainerProps) {
  const t = useTranslations('store.productExpiry.reportsPage');
  const [isPending, startTransition] = useTransition();

  const [searchParams, setSearchParams] = useQueryStates(
    {
      page: parseAsInteger.withDefault(1),
      pageSize: parseAsInteger.withDefault(BATCH_ADJUSTMENT_PAGE_SIZE),
    },
    { shallow: false },
  );

  // Read-only — status/type/batchId are written by ExpiryReportsFilters;
  // only used here to pick the right empty-state copy.
  const [filterParams] = useQueryStates({
    status: parseAsString.withDefault(''),
    type: parseAsString.withDefault(''),
    batchId: parseAsString.withDefault(''),
  });
  const hasActiveFilters = !!(filterParams.status || filterParams.type || filterParams.batchId);

  const handlePageChange = (newPage: number) => {
    startTransition(() => {
      void setSearchParams({ page: newPage });
    });
  };

  const handlePageSizeChange = (newSize: string) => {
    startTransition(() => {
      void setSearchParams({ pageSize: parseInt(newSize, 10), page: 1 });
    });
  };

  return (
    <div
      className={cn(
        'flex w-full flex-col gap-6 grow transition-opacity duration-200',
        isPending && 'opacity-60 pointer-events-none',
      )}
    >
      {adjustments.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-24">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 ring-1 ring-border shadow-sm">
            <FileX className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="mb-2 text-xl font-semibold tracking-tight">{t('emptyTitle')}</h3>
          <p className="max-w-100 text-center text-sm text-muted-foreground leading-relaxed">
            {hasActiveFilters ? t('emptyFiltered') : t('emptyDefault')}
          </p>
        </div>
      ) : (
        <IndustrialTableShell>
          <ExpiryReportsColumnHeader />
          <div className="flex flex-col divide-y divide-border">
            {adjustments.map((adjustment) => (
              <ExpiryReportCardRow
                key={adjustment.id}
                adjustment={adjustment}
                subdomain={subdomain}
                isOwnerOrAdmin={isOwnerOrAdmin}
              />
            ))}
          </div>
        </IndustrialTableShell>
      )}

      <ListPagination
        currentPage={searchParams.page}
        pageSize={searchParams.pageSize}
        totalItems={total}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        isPending={isPending}
      />
    </div>
  );
}
