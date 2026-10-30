import { TableSkeleton } from '@/features/global/components/table/table-skeleton';
import { SALE_EVENTS_TABLE_COLUMNS } from '@/features/sale-events/constants';
import type { SaleEventListSkeletonProps } from '@/features/sale-events/types';

export function SaleEventListSkeleton({ count = 4 }: SaleEventListSkeletonProps) {
  return <TableSkeleton columns={SALE_EVENTS_TABLE_COLUMNS} rows={count} />;
}
