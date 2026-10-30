'use client';

import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { OrderListColumnHeader } from '@/features/sales/components/order-list-column-header';
import { ORDER_DEFAULT_PAGE_SIZE, ORDER_LIST_SKELETON_ROWS, ORDER_ROW_GRID_CLASSNAME } from '@/features/sales/constants';

export function OrderListSkeleton() {
  return (
    <ListSkeleton
      header={<OrderListColumnHeader />}
      rows={ORDER_LIST_SKELETON_ROWS}
      gridClassName={ORDER_ROW_GRID_CLASSNAME}
      columns={6}
      showAmount
      pagination={
        <ListPagination
          currentPage={1}
          pageSize={ORDER_DEFAULT_PAGE_SIZE}
          totalItems={0}
          isLoading={true}
        />
      }
    />
  );
}
