import { getTranslations } from 'next-intl/server';

import { getBatchAdjustmentsByStoreAction } from '@/features/product-expiry/actions/get-batch-adjustments-by-store.action';
import { ExpiryReportsContainer } from '@/features/product-expiry/components/expiry-reports-container';

interface ExpiryReportsFetcherProps {
  subdomain: string;
  isOwnerOrAdmin: boolean;
  searchParams: Record<string, string | string[] | undefined>;
}

/**
 * ExpiryReportsFetcher - async Server Component wrapped in <Suspense> by the
 * page. Calls the same server action the client-side RecentReportsDialog
 * uses — same pattern as ProductListFetcher/BranchListFetcher calling their
 * respective actions server-side.
 */
export async function ExpiryReportsFetcher({ subdomain, isOwnerOrAdmin, searchParams }: ExpiryReportsFetcherProps) {
  const t = await getTranslations('store.productExpiry.reportsPage');

  const result = await getBatchAdjustmentsByStoreAction(subdomain, searchParams);

  if (result.hasError || !result.payload) {
    return (
      <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
        <p className="text-destructive">{t('loadError')}</p>
      </div>
    );
  }

  return (
    <ExpiryReportsContainer
      adjustments={result.payload.adjustments}
      total={result.payload.total}
      subdomain={subdomain}
      isOwnerOrAdmin={isOwnerOrAdmin}
    />
  );
}
