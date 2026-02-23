"use client";

import { useQueryStates, parseAsInteger, parseAsString } from 'nuqs';

import { ProductFilters } from '@/features/products/components/product-filters';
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
        sort: parseAsString.withDefault('createdAt'),
        page: parseAsInteger.withDefault(1),
        pageSize: parseAsInteger.withDefault(10),
    });

    const noop = () => { };

    return (
        <div className="flex w-full flex-col gap-4">
            {/* Actual filters UI but as static/loading state */}
            <ProductFilters
                search={searchParams.search}
                sort={searchParams.sort}
                status={searchParams.status}
                onSearchChange={noop}
                onSortChange={noop}
                onStatusChange={noop}
                onClearFilters={noop}
                isPending={true}
            />

            <div className="flex w-full flex-col gap-1.5">
                {/* Actual Header row with column labels */}
                <div className="mb-2 flex items-center rounded-lg border bg-muted/30 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <div className="flex w-10 shrink-0 items-center justify-center -ml-2">
                        <input
                            type="checkbox"
                            disabled
                            className="h-4 w-4 rounded border-border bg-background text-primary opacity-50"
                        />
                    </div>
                    <div className="flex h-10 items-center pl-10">Producto</div>
                    <div className="flex flex-1 items-center justify-center">SKU</div>
                    <div className="flex flex-1 items-center justify-center">Estado</div>
                    <div className="flex flex-1 items-center justify-center">Precio</div>
                    <div className="flex flex-1 items-center justify-center">Stock</div>
                    <div className="flex w-[100px] items-center justify-end pr-2">Acciones</div>
                </div>

                {/* Card row skeletons */}
                <div className="flex flex-col gap-1.5">
                    {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
                        <Skeleton key={i} className="h-16 w-full rounded-lg" />
                    ))}
                </div>
            </div>

            {/* Pagination in loading state */}
            <ProductPagination
                currentPage={searchParams.page}
                pageSize={searchParams.pageSize}
                totalItems={0}
                isLoading={true}
                onPageChange={noop}
                onPageSizeChange={noop}
            />
        </div>
    );
}
