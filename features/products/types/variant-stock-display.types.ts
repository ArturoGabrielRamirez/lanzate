import type { AdminProductVariant } from '@/features/products/types/product-detail.types';

export interface VariantStockDisplayProps {
  variant: Pick<AdminProductVariant, 'isStockTracked' | 'totalStock' | 'inventory'>;
}
