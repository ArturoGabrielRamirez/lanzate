import { getProductsAction } from '@/features/products/actions';
import { ProductListContainer } from '@/features/products/components/product-list-container';
import { parseProductQueryParams } from '@/features/products/utils';

type RawSearchParams = Record<string, string | string[] | undefined>;

interface ProductListFetcherProps {
    storeId: string;
    subdomain: string;
    searchParams: RawSearchParams;
}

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
            <div className="bg-[#f8f5f2] px-2 dark:bg-background">
                <div className="container mx-auto py-8">
                    <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
                        <p className="text-destructive">
                            Error al cargar los productos. Por favor intenta nuevamente.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <ProductListContainer
            products={productsResult.payload.data}
            total={productsResult.payload.total}
            storeId={storeId}
            subdomain={subdomain}
        />
    );
}
