import { getTranslations } from 'next-intl/server';

import { ErrorState } from "@/features/global/components/error-state/error-state";
import { ProductListContainer } from '@/features/products/components/product-list-container';
import type { ProductListFetcherProps } from '@/features/products/types';
import { loadProductsPage } from '@/features/products/utils/load-products-page';

/**
 * ProductListFetcher Component
 *
 * Async server component that fetches products for a given store and
 * renders ProductListContainer with the result.
 *
 * Designed to be wrapped in a <Suspense> boundary in the parent page so
 * the store ownership check (requireAuth + getOwnedStoreBySubdomainData)
 * can resolve first while this component streams in independently.
 *
 * Permission flags (canEdit, canDelete, canDuplicate, canManageStock) are
 * forwarded to ProductListContainer so action buttons are conditionally rendered.
 */
export async function ProductListFetcher({
    storeId,
    subdomain,
    searchParams,
    canCreate = true,
    canEdit = true,
    canDelete = true,
    canDuplicate = true,
    canManageStock = true,
}: ProductListFetcherProps) {
    const t = await getTranslations('products.fetcher');

    const { payload, page, pageSize } = await loadProductsPage(storeId, searchParams);

    if (!payload) {
        return <ErrorState title={t('loadError')} />;
    }

    return (
        <div className="flex flex-col gap-3 grow">
            <ProductListContainer
                products={payload.data}
                total={payload.total}
                page={page}
                pageSize={pageSize}
                totalAll={payload.totalAll}
                storeId={storeId}
                subdomain={subdomain}
                canCreate={canCreate}
                canEdit={canEdit}
                canDelete={canDelete}
                canDuplicate={canDuplicate}
                canManageStock={canManageStock}
            />
        </div>
    );
}
