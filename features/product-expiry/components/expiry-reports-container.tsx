'use client';

import { FileX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsString, useQueryStates } from 'nuqs';

import { Button } from '@/features/global/components/button/button';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { ExpiryReportCardRow } from '@/features/product-expiry/components/expiry-report-card-row';
import { ExpiryReportsColumnHeader } from '@/features/product-expiry/components/expiry-reports-column-header';
import { ExpiryReportsFooter } from '@/features/product-expiry/components/expiry-reports-footer';
import type { ExpiryReportsContainerProps } from '@/features/product-expiry/types/expiry-reports-ui.types';
import { Link } from '@/i18n/navigation';

/**
 * ExpiryReportsContainer - the list below the toolbar: the industrial table shell with its column
 * header and the report rows, and the ListFooter as its last child (the container holds the total
 * the server fetched, so the paginator lives here, as in the other migrated lists). No row/grid
 * layout toggle and no keyboard-nav shortcuts: this page doesn't need them.
 */
export function ExpiryReportsContainer({
  adjustments,
  total,
  page,
  pageSize,
  subdomain,
  isOwnerOrAdmin,
}: ExpiryReportsContainerProps) {
  const t = useTranslations('store.productExpiry.reportsPage');

  // Read-only — search/status/type/batchId are written by ExpiryReportsFilters;
  // only used here to pick the right empty-state copy.
  const [filterParams] = useQueryStates({
    search: parseAsString.withDefault(''),
    status: parseAsString.withDefault(''),
    type: parseAsString.withDefault(''),
    batchId: parseAsString.withDefault(''),
  });
  const hasActiveFilters = !!(filterParams.search || filterParams.status || filterParams.type || filterParams.batchId);

  return (
    <div className="flex w-full grow flex-col gap-6">
      <div className="flex flex-1 flex-col gap-1.5">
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
      </div>

      <ExpiryReportsFooter total={total} page={page} pageSize={pageSize} />
    </div>
  );
}
