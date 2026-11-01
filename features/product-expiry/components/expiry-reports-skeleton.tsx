'use client';

import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { ExpiryReportsColumnHeader } from '@/features/product-expiry/components/expiry-reports-column-header';
import {
  BATCH_ADJUSTMENT_PAGE_SIZE,
  BATCH_SKELETON_ROWS,
  EXPIRY_REPORT_ROW_GRID_CLASSNAME,
} from '@/features/product-expiry/constants';

/** Loading state of the expiry reports list: its table and pagination, in the same frame as the loaded list. */
export function ExpiryReportsSkeleton() {
  return (
    <ListSkeleton
      header={<ExpiryReportsColumnHeader />}
      rows={BATCH_SKELETON_ROWS}
      gridClassName={EXPIRY_REPORT_ROW_GRID_CLASSNAME}
      columns={5}
      pagination={
        <ListPagination
          currentPage={1}
          pageSize={BATCH_ADJUSTMENT_PAGE_SIZE}
          totalItems={0}
          isLoading={true}
        />
      }
    />
  );
}
