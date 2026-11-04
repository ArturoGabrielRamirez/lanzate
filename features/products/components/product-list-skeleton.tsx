"use client";

import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { ProductListColumnHeader } from '@/features/products/components/product-list-column-header';
import { ProductPagination } from '@/features/products/components/product-pagination';
import { PRODUCT_DEFAULT_PAGE_SIZE, PRODUCT_LIST_SKELETON_ROWS, PRODUCT_ROW_GRID_CLASSNAME } from '@/features/products/constants';

export function ProductListSkeleton() {
    return (
        <ListSkeleton
            header={<ProductListColumnHeader />}
            rows={PRODUCT_LIST_SKELETON_ROWS}
            gridClassName={PRODUCT_ROW_GRID_CLASSNAME}
            columns={5}
            rowClassName="min-h-19"
            showAmount
            actionButtons={6}
            extraActionsClassName="hidden xl:block"
            middleCells={['md:flex', 'md:flex', 'xl:flex']}
            middleKinds={['chip', 'chip', 'text-button']}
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
