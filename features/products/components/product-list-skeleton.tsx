"use client";

import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { ProductListColumnHeader } from '@/features/products/components/product-list-column-header';
import { ProductPagination } from '@/features/products/components/product-pagination';
import { PRODUCT_DEFAULT_PAGE_SIZE, PRODUCT_LIST_SKELETON_ROWS } from '@/features/products/constants';

export function ProductListSkeleton() {
    return (
        <ListSkeleton
            header={<ProductListColumnHeader />}
            rows={PRODUCT_LIST_SKELETON_ROWS}
            pagination={
                <ProductPagination
                    currentPage={1}
                    pageSize={PRODUCT_DEFAULT_PAGE_SIZE}
                    totalItems={0}
                    isLoading={true}
                    onPageChange={() => { }}
                    onPageSizeChange={() => { }}
                />
            }
        />
    );
}
