import { getTranslations } from 'next-intl/server';

import { ErrorState } from '@/features/global/components/error-state/error-state';
import { getBatchAdjustmentsByStoreAction } from '@/features/product-expiry/actions/get-batch-adjustments-by-store.action';
import { ExpiryReportsContainer } from '@/features/product-expiry/components/expiry-reports-container';
import { parseExpiryReportsParams } from '@/features/product-expiry/utils/parse-expiry-reports-params';

interface ExpiryReportsFetcherProps {
  subdomain: string;
  isOwnerOrAdmin: boolean;
  searchParams: Record<string, string | string[] | undefined>;
}

/**
 * ExpiryReportsFetcher - async Server Component wrapped in <Suspense> by the
 * page. Calls the same server action the client-side RecentReportsDialog
 * uses — same pattern as ProductListFetcher/BranchListFetcher calling their
 * respective actions server-side. The paging is read with `parseExpiryReportsParams`
 * (valid page sizes only), so the footer always shows a size that is an option.
 */
export async function ExpiryReportsFetcher({ subdomain, isOwnerOrAdmin, searchParams }: ExpiryReportsFetcherProps) {
  const t = await getTranslations('store.productExpiry.reportsPage');
  const { page, pageSize, query } = parseExpiryReportsParams(searchParams);

  const result = await getBatchAdjustmentsByStoreAction(subdomain, query);

  if (result.hasError || !result.payload) {
    return <ErrorState title={t('loadError')} />;
  }

  return (
    <ExpiryReportsContainer
      adjustments={result.payload.adjustments}
      total={result.payload.total}
      page={page}
      pageSize={pageSize}
      subdomain={subdomain}
      isOwnerOrAdmin={isOwnerOrAdmin}
    />
  );
}
