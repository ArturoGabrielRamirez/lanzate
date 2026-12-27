import { ListFooter } from '@/features/global/components/list-footer/list-footer';
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { DEFAULT_PAGE_SIZE } from '@/features/global/constants/pagination.constants';
import { ExpiryTrackedColumnHeader } from '@/features/product-expiry/components/expiry-tracked-column-header';
import {
  EXPIRY_LIST_SKELETON_ROWS,
  EXPIRY_TRACKED_ROW_GRID_CLASSNAME,
  EXPIRY_UNTRACKED_ROW_GRID_CLASSNAME,
} from '@/features/product-expiry/constants/table';
import type { ExpiryListBodySkeletonProps } from '@/features/product-expiry/types/expiry-list.types';

/**
 * Loading state of a list of the expiry page: the rows in the industrial shell (the tracked list
 * with its column header: product, lots, status, alert, actions) and the footer, in the same place
 * as the loaded list.
 */
export function ExpiryListBodySkeleton({ withHeader = true }: ExpiryListBodySkeletonProps) {
  return (
    <ListSkeleton
      header={withHeader ? <ExpiryTrackedColumnHeader /> : null}
      rows={EXPIRY_LIST_SKELETON_ROWS}
      gridClassName={withHeader ? EXPIRY_TRACKED_ROW_GRID_CLASSNAME : EXPIRY_UNTRACKED_ROW_GRID_CLASSNAME}
      columns={withHeader ? 5 : 2}
      actionButtons={withHeader ? 3 : 1}
      middleCells={['md:flex', 'md:flex', 'xl:flex']}
      pagination={<ListFooter currentPage={1} pageSize={DEFAULT_PAGE_SIZE} totalItems={0} isLoading={true} />}
    />
  );
}
