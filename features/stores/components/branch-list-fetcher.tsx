import { getTranslations } from 'next-intl/server';

import { ErrorState } from "@/features/global/components/error-state/error-state";
import { getBranchesAction } from '@/features/stores/actions/get-branches.action';
import { BranchListContainer } from '@/features/stores/components/branch-list-container';
import type { BranchListFetcherProps } from '@/features/stores/types/components';
import { parseBranchQueryParams } from '@/features/stores/utils/branch-params';

/**
 * BranchListFetcher Component
 *
 * Async server component that fetches paginated branches and renders
 * BranchListContainer. Designed to be wrapped in a <Suspense> boundary.
 */
export async function BranchListFetcher({
    storeId,
    subdomain,
    searchParams,
    canManageStock = true,
}: BranchListFetcherProps) {
    const t = await getTranslations('store.branchFetcher');
    const { search, sortBy, sortOrder, page, pageSize } =
        parseBranchQueryParams(searchParams);

    const result = await getBranchesAction({
        storeId,
        page,
        pageSize,
        search: search || undefined,
        sortBy,
        sortOrder,
    });

    if (result.hasError || !result.payload) {
        return <ErrorState title={t('loadError')} />;
    }

    return (
        <BranchListContainer
            branches={result.payload.data}
            total={result.payload.total}
            storeId={storeId}
            subdomain={subdomain}
            canManageStock={canManageStock}
        />
    );
}
