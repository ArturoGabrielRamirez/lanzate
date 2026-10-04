import { getTranslations } from 'next-intl/server';

import { getProductsAction } from '@/features/products/actions';
import { ProductListContainer } from '@/features/products/components/product-list-container';
import type { ProductListFetcherProps } from '@/features/products/types';
import { parseProductQueryParams } from '@/features/products/utils';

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

    const { search, status, sortBy, sortOrder, page, pageSize } =
        parseProductQueryParams(searchParams);

    const productsResult = await getProductsAction({
        storeId,
        page,
        pageSize,
        search: search || undefined,
        status,
        sortBy,
        sortOrder,
    });

    if (productsResult.hasError || !productsResult.payload) {
        return (
            <div className="">
                <div className="container mx-auto py-8">
                    <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
                        <p className="text-destructive">
                            {t('loadError')}
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-3 grow">
            <ProductListContainer
                products={productsResult.payload.data}
                total={productsResult.payload.total}
                totalAll={productsResult.payload.totalAll}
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
