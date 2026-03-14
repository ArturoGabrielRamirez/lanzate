"use client";

import { useTranslations } from 'next-intl';
import { useQueryStates, parseAsInteger, parseAsString } from 'nuqs';

import { ProductFilters } from '@/features/products/components/product-filters';
import { ProductPagination } from '@/features/products/components/product-pagination';
import { PRODUCT_DEFAULT_PAGE_SIZE, PRODUCT_DEFAULT_SORT } from '@/features/products/constants';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

const SKELETON_ROWS = 5;

/**
 * ProductListSkeleton Component
 *
 * Fallback UI displayed inside the Suspense boundary while
 * ProductListFetcher is resolving. Mirrors the visual structure
 * of ProductListContainer so the layout does not shift on load.
 */
export function ProductListSkeleton() {
    const t = useTranslations('products.list');
    // nuqs search params state management (read-only for skeleton)
    const [searchParams] = useQueryStates({
        search: parseAsString.withDefault(''),
        status: parseAsString.withDefault(''),
        sort: parseAsString.withDefault(PRODUCT_DEFAULT_SORT),
        page: parseAsInteger.withDefault(1),
        pageSize: parseAsInteger.withDefault(PRODUCT_DEFAULT_PAGE_SIZE),
    });

    const noop = () => { };

    return (
        <div className="flex min-h-[calc(100vh-280px)] w-full flex-col gap-6">
            <div className="flex flex-1 flex-col gap-2">
                {/* Real filters UI with isPending=true to show loading state */}
                <ProductFilters
                    search={searchParams.search}
                    sort={searchParams.sort}
                    status={searchParams.status}
                    isPending={true}
                    onSearchChange={noop}
                    onSortChange={noop}
                    onStatusChange={noop}
                    onClearFilters={noop}
                />

                <div className="flex w-full flex-col gap-1.5">
                    {/* Real column header row */}
                    <div className="flex items-center rounded-lg border bg-muted/40 px-4 py-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80 ring-1 ring-border/50">
                        <div className="flex w-10 shrink-0 items-center justify-center -ml-2">
                            <input
                                type="checkbox"
                                disabled
                                className="h-4 w-4 rounded border-border bg-background text-primary focus:ring-2 focus:ring-primary/20 focus:ring-offset-0 transition-all cursor-not-allowed opacity-50"
                            />
                        </div>
                        <div className="flex h-8 items-center pl-10">{t('columnProduct')}</div>
                        <div className="flex flex-1 items-center justify-center">{t('columnSku')}</div>
                        <div className="flex flex-1 items-center justify-center">{t('columnStatus')}</div>
                        <div className="flex flex-1 items-center justify-center">{t('columnPrice')}</div>
                        <div className="flex flex-1 items-center justify-center">{t('columnStock')}</div>
                        <div className="flex w-25 items-center justify-end pr-2 text-right">{t('columnActions')}</div>
                    </div>

                    {/* Card row skeletons — only rows are skeletal */}
                    <div className="flex flex-col gap-2">
                        {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
                            <Skeleton key={i} className="h-20 w-full rounded-xl" />
                        ))}
                    </div>
                </div>
            </div>

            {/* Pagination in loading state - anchored bottom */}
            <div className="mt-auto pt-4 border-t border-border/40">
                <ProductPagination
                    currentPage={searchParams.page}
                    pageSize={searchParams.pageSize}
                    totalItems={0}
                    isLoading={true}
                    onPageChange={noop}
                    onPageSizeChange={noop}
                />
            </div>
        </div>
    );
}
