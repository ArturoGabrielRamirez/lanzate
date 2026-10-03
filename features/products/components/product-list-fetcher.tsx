import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { getProductsAction } from '@/features/products/actions';
import { ProductListContainer } from '@/features/products/components/product-list-container';
import type { ProductListFetcherProps } from '@/features/products/types';
import { parseProductQueryParams } from '@/features/products/utils';
import { getStoreAccessContextData } from '@/features/stores/data';

/**
 * ProductListFetcher Component
 *
 * Async server component that fetches products for a given store and
 * renders ProductListContainer with the result.
 *
 * Designed to be wrapped in a <Suspense> boundary in the parent page so
 * the store ownership check (requireAuth + getOwnedStoreBySubdomainData)
 * can resolve first while this component streams in independently.
 */
export async function ProductListFetcher({
    storeId,
    subdomain,
    searchParams,
}: ProductListFetcherProps) {
    const t = await getTranslations('products.fetcher');

    const { search, status, sortBy, sortOrder, page, pageSize } =
        parseProductQueryParams(searchParams);

    const [productsResult, { dbUser }] = await Promise.all([
        getProductsAction({
            storeId,
            page,
            pageSize,
            search: search || undefined,
            status,
            sortBy,
            sortOrder,
        }),
        requireAuth(),
    ]);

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

    const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), dbUser.id);
    const canDelete = accessContext?.isOwner || accessContext?.permissions?.can_update_products === true;

    return (
        <div className="flex flex-col gap-3 grow">
            <ProductListContainer
                products={productsResult.payload.data}
                total={productsResult.payload.total}
                totalAll={productsResult.payload.totalAll}
                storeId={storeId}
                subdomain={subdomain}
                canDelete={canDelete}
            />
        </div>
    );
}
