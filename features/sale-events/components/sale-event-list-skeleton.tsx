import { TableSkeleton } from '@/features/global/components/table/table-skeleton';
import { SALE_EVENT_SKELETON_ROWS, SALE_EVENTS_TABLE_COLUMNS } from '@/features/sale-events/constants';
import type { SaleEventListSkeletonProps } from '@/features/sale-events/types';

export function SaleEventListSkeleton({ count = SALE_EVENT_SKELETON_ROWS }: SaleEventListSkeletonProps) {
  return <TableSkeleton columns={SALE_EVENTS_TABLE_COLUMNS} rows={count} />;
}
