import { getTranslations } from 'next-intl/server';

import { getProductsAction } from '@/features/products/actions';
import { AddProductButtonGate } from '@/features/products/components/add-product-button-gate';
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
 * When accountType is provided, renders AddProductButtonGate above the list
 * using the totalAll count (unfiltered) for limit checks.
 */
export async function ProductListFetcher({
    storeId,
    subdomain,
    searchParams,
    accountType,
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
        <div className="flex flex-col gap-3">
            {/* {accountType && (
                <div className="flex justify-end">
                    <AddProductButtonGate
                        currentProductCount={productsResult.payload.totalAll}
                        accountType={accountType}
                        storeId={storeId}
                    />
                </div>
            )} */}
            <ProductListContainer
                products={productsResult.payload.data}
                total={productsResult.payload.total}
                totalAll={productsResult.payload.totalAll}
                storeId={storeId}
                subdomain={subdomain}
            />
        </div>
    );
}
