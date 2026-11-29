'use client';

import { ListFooter } from '@/features/global/components/list-footer/list-footer';
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { DEFAULT_PAGE_SIZE } from '@/features/global/constants/pagination.constants';
import { OrderListColumnHeader } from '@/features/sales/components/order-list-column-header';
import { ORDER_LIST_SKELETON_ROWS, ORDER_ROW_GRID_CLASSNAME } from '@/features/sales/constants';

/**
 * Loading state of the orders list: the same industrial table, header and footer as the loaded
 * list (the toolbar is outside the Suspense, so it is already drawn; the route's loading.tsx adds
 * its own toolbar skeleton). The row draws the two action buttons of a computer: view and print.
 */
export function OrderListSkeleton() {
  return (
    <ListSkeleton
      header={<OrderListColumnHeader />}
      rows={ORDER_LIST_SKELETON_ROWS}
      gridClassName={ORDER_ROW_GRID_CLASSNAME}
      columns={6}
      showAmount
      actionButtons={3}
      pagination={<ListFooter currentPage={1} pageSize={DEFAULT_PAGE_SIZE} totalItems={0} isLoading={true} />}
    />
  );
}
