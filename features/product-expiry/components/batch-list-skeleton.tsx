import { TableSkeleton } from '@/features/global/components/table/table-skeleton';
import { BATCH_SKELETON_ROWS, BATCH_TABLE_COLUMNS } from '@/features/product-expiry/constants';
import type { BatchListSkeletonProps } from '@/features/product-expiry/types';

export function BatchListSkeleton({ count = BATCH_SKELETON_ROWS }: BatchListSkeletonProps) {
  return <TableSkeleton columns={BATCH_TABLE_COLUMNS} rows={count} />;
}
