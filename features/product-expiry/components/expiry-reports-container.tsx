'use client';

import { FileX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useTransition } from 'react';

import { Button } from '@/features/global/components/button/button';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { ExpiryReportCardRow } from '@/features/product-expiry/components/expiry-report-card-row';
import { ExpiryReportsColumnHeader } from '@/features/product-expiry/components/expiry-reports-column-header';
import { BATCH_ADJUSTMENT_PAGE_SIZE } from '@/features/product-expiry/constants';
import type { ExpiryReportsContainerProps } from '@/features/product-expiry/types/expiry-reports-ui.types';
import { cn } from '@/features/shadcn/utils/cn';
import { Link } from '@/i18n/navigation';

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

  // Read-only — search/status/type/batchId are written by ExpiryReportsFilters;
  // only used here to pick the right empty-state copy.
  const [filterParams] = useQueryStates({
    search: parseAsString.withDefault(''),
    status: parseAsString.withDefault(''),
    type: parseAsString.withDefault(''),
    batchId: parseAsString.withDefault(''),
  });
  const hasActiveFilters = !!(filterParams.search || filterParams.status || filterParams.type || filterParams.batchId);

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
        <EmptyState
          icon={<FileX className="h-4 w-4" />}
          title={t('emptyTitle')}
          // With no report yet, the empty state is where the page explains how reports work (it used
          // to be a notice above the filters too) and, as the reader sees it, who approves them
          description={
            hasActiveFilters
              ? t('emptyFiltered')
              : `${t('emptyDefault')} ${isOwnerOrAdmin ? t('emptyCanApprove') : t('emptyWaiting')}`
          }
          action={
            hasActiveFilters ? undefined : (
              <Button asChild size="sm" className="max-md:w-full">
                <Link href={`/stores/${subdomain}/products/expiry`}>{t('goToExpiry')}</Link>
              </Button>
            )
          }
        />
      ) : (
        <IndustrialTableShell>
          <ExpiryReportsColumnHeader />
          <div className="flex flex-col divide-y divide-border">
            {adjustments.map((adjustment) => (
              <div key={adjustment.id}>
                <ExpiryReportCardRow
                  adjustment={adjustment}
                  subdomain={subdomain}
                  isOwnerOrAdmin={isOwnerOrAdmin}
                />
              </div>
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
