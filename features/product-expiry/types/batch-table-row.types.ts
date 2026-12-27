import type { BatchTableProps, ProductBatchRow } from '@/features/product-expiry/types/product-expiry.types';

export interface BatchTableRowProps extends Pick<BatchTableProps, 'storeId' | 'subdomain' | 'isOwnerOrAdmin'> {
  batch: ProductBatchRow;
}
