import { ListFooter } from '@/features/global/components/list-footer/list-footer';
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { DEFAULT_PAGE_SIZE } from '@/features/global/constants/pagination.constants';
import { SaleEventListColumnHeader } from '@/features/sale-events/components/sale-event-list-column-header';
import {
  SALE_EVENT_LIST_COLUMNS,
  SALE_EVENT_ROW_GRID_CLASSNAME,
  SALE_EVENT_SKELETON_ROWS,
} from '@/features/sale-events/constants';
import type { SaleEventListSkeletonProps } from '@/features/sale-events/types';

/**
 * Loading state of the campaigns list: the same industrial table, header and footer as the loaded
 * list (the toolbar is outside the Suspense, so it is already drawn). The row draws the five
 * action buttons of a computer: view, edit, flyer, pause or resume, and "more".
 */
export function SaleEventListSkeleton({ count = SALE_EVENT_SKELETON_ROWS }: SaleEventListSkeletonProps) {
  return (
    <ListSkeleton
      header={<SaleEventListColumnHeader />}
      rows={count}
      gridClassName={SALE_EVENT_ROW_GRID_CLASSNAME}
      columns={SALE_EVENT_LIST_COLUMNS}
      actionButtons={5}
      pagination={<ListFooter currentPage={1} pageSize={DEFAULT_PAGE_SIZE} totalItems={0} isLoading={true} />}
    />
  );
}
