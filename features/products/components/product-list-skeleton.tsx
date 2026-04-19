"use client";

import { ProductListColumnHeader } from '@/features/products/components/product-list-column-header';
import { ProductPagination } from '@/features/products/components/product-pagination';
import { PRODUCT_DEFAULT_PAGE_SIZE, PRODUCT_LIST_SKELETON_ROWS } from '@/features/products/constants';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function ProductListSkeleton() {
    return (
        <div className="flex min-h-[calc(100vh-280px)] w-full flex-col gap-6">
            <div className="flex flex-1 flex-col gap-1.5">
                <ProductListColumnHeader />
                <div className="flex flex-col gap-2">
                    {Array.from({ length: PRODUCT_LIST_SKELETON_ROWS }).map((_, i) => (
                        <Skeleton key={i} className="h-16 w-full rounded-xl" />
                    ))}
                </div>
            </div>

            <div className="mt-auto pt-4 border-t border-border/40">
                <ProductPagination
                    currentPage={1}
                    pageSize={PRODUCT_DEFAULT_PAGE_SIZE}
                    totalItems={0}
                    isLoading={true}
                    onPageChange={() => { }}
                    onPageSizeChange={() => { }}
                />
            </div>
        </div>
    );
}
