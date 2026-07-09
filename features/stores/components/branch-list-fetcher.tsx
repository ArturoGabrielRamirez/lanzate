import { getTranslations } from 'next-intl/server';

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
        return (
            <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
                <p className="text-destructive">
                    {t('loadError')}
                </p>
            </div>
        );
    }

    const branches = result.payload.data.map((b) => ({
        ...b,
        deliveryFlatRate: b.deliveryFlatRate !== null ? Number(b.deliveryFlatRate) : null,
        deliveryFreeAbove: b.deliveryFreeAbove !== null ? Number(b.deliveryFreeAbove) : null,
    }));

    return (
        <BranchListContainer
            branches={branches}
            total={result.payload.total}
            storeId={storeId}
            subdomain={subdomain}
        />
    );
}
