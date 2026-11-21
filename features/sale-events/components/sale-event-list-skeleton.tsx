import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { SaleEventListColumnHeader } from '@/features/sale-events/components/sale-event-list-column-header';
import {
  SALE_EVENT_DEFAULT_PAGE_SIZE,
  SALE_EVENT_LIST_COLUMNS,
  SALE_EVENT_ROW_GRID_CLASSNAME,
  SALE_EVENT_SKELETON_ROWS,
} from '@/features/sale-events/constants';
import type { SaleEventListSkeletonProps } from '@/features/sale-events/types';

/** Loading state of the campaigns list: the same industrial table, header and pagination. */
export function SaleEventListSkeleton({ count = SALE_EVENT_SKELETON_ROWS }: SaleEventListSkeletonProps) {
  return (
    <ListSkeleton
      header={<SaleEventListColumnHeader />}
      rows={count}
      gridClassName={SALE_EVENT_ROW_GRID_CLASSNAME}
      columns={SALE_EVENT_LIST_COLUMNS}
      actionButtons={4}
      pagination={
        <ListPagination
          currentPage={1}
          pageSize={SALE_EVENT_DEFAULT_PAGE_SIZE}
          totalItems={0}
          isLoading={true}
        />
      }
    />
  );
}
