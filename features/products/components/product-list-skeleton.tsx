"use client";

import { useQueryStates, parseAsInteger, parseAsString } from 'nuqs';

import { ProductPagination } from '@/features/products/components/product-pagination';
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
    // nuqs search params state management (read-only for skeleton)
    const [searchParams] = useQueryStates({
        search: parseAsString.withDefault(''),
        status: parseAsString.withDefault(''),
        sort: parseAsString.withDefault('createdAt-desc'),
        page: parseAsInteger.withDefault(1),
        pageSize: parseAsInteger.withDefault(10),
    });

    const noop = () => { };

    return (
        <div className="flex min-h-[calc(100vh-280px)] w-full flex-col gap-6">
            <div className="flex flex-1 flex-col gap-6">
                {/* Unified filters skeleton structure */}
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-1 flex-col gap-3 md:flex-row md:items-center">
                        <Skeleton className="h-9 w-full md:w-[220px] rounded-md" />
                        <div className="flex items-center gap-2">
                            <Skeleton className="h-8 w-24 rounded-full" />
                            <Skeleton className="h-4 w-16 rounded-full" />
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Skeleton className="h-9 w-[140px] rounded-md" />
                        <Skeleton className="h-9 w-[150px] rounded-md" />
                    </div>
                </div>

                <div className="flex w-full flex-col gap-2">
                    {/* Header row skeleton */}
                    <div className="mb-1 flex h-14 items-center rounded-lg border bg-muted/40 px-4 py-2 ring-1 ring-border/50">
                        <Skeleton className="h-4 w-4 rounded" />
                        <div className="flex-1 ml-10 flex gap-4">
                            <Skeleton className="h-4 flex-1" />
                            <Skeleton className="h-4 flex-1" />
                            <Skeleton className="h-4 flex-1" />
                            <Skeleton className="h-4 flex-1" />
                        </div>
                    </div>

                    {/* Card row skeletons */}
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
