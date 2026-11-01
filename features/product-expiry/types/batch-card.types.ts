import type { BatchTableProps, ProductBatchRow } from '@/features/product-expiry/types/product-expiry.types';

export interface BatchCardProps extends Pick<BatchTableProps, 'storeId' | 'subdomain' | 'isOwnerOrAdmin'> {
  batch: ProductBatchRow;
}

export interface BatchCardListProps extends Pick<BatchTableProps, 'storeId' | 'subdomain' | 'isOwnerOrAdmin'> {
  batches: ProductBatchRow[];
}
