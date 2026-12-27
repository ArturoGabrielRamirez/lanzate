import { getTranslations } from 'next-intl/server';

import { ErrorState } from "@/features/global/components/error-state/error-state";
import { BranchListContainer } from '@/features/stores/components/branch-list-container';
import type { BranchListFetcherProps } from '@/features/stores/types/components';
import { loadBranchesPage } from '@/features/stores/utils/load-branches-page';

/**
 * BranchListFetcher Component
 *
 * Async server component that fetches paginated branches and renders
 * BranchListContainer. A stale page past the end is clamped to the last one by
 * `loadBranchesPage`; the effective page and page size go down to the footer.
 * Designed to be wrapped in a <Suspense> boundary.
 */
export async function BranchListFetcher({
    storeId,
    subdomain,
    searchParams,
    canManageStock = true,
}: BranchListFetcherProps) {
    const t = await getTranslations('store.branchFetcher');
    const { payload, page, pageSize } = await loadBranchesPage(storeId, searchParams);

    if (!payload) {
        return <ErrorState title={t('loadError')} />;
    }

    return (
        <BranchListContainer
            branches={payload.data}
            summaries={payload.summaries}
            total={payload.total}
            page={page}
            pageSize={pageSize}
            storeId={storeId}
            subdomain={subdomain}
            canManageStock={canManageStock}
        />
    );
}
