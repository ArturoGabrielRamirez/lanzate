import { TableSkeleton } from '@/features/global/components/table/table-skeleton';
import type { BatchListSkeletonProps } from '@/features/product-expiry/types';

/** One column per column of BatchTable (product, variant, branch, code, quantity, status, expiry, received, actions). */
const BATCH_TABLE_COLUMNS = 9;

export function BatchListSkeleton({ count = 5 }: BatchListSkeletonProps) {
  return <TableSkeleton columns={BATCH_TABLE_COLUMNS} rows={count} />;
}
