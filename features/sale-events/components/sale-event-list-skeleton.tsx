import { TableSkeleton } from '@/features/global/components/table/table-skeleton';
import type { SaleEventListSkeletonProps } from '@/features/sale-events/types';

/** One column per column of SaleEventsTable (name, discount, scope, status, start, end, actions). */
const SALE_EVENTS_TABLE_COLUMNS = 7;

export function SaleEventListSkeleton({ count = 4 }: SaleEventListSkeletonProps) {
  return <TableSkeleton columns={SALE_EVENTS_TABLE_COLUMNS} rows={count} />;
}
