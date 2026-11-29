import type { StatusTone } from '@/features/global/types/status-badge.types';
import type { ProductStockBadgeState } from '@/features/products/types/product-stock-badge.types';

import type { ProductStatus } from '@prisma/client';

/** Tone of the status badge of each status of a product in the list. */
export const PRODUCT_STATUS_TONE: Record<ProductStatus, StatusTone> = {
  ACTIVE: 'success',
  DRAFT: 'muted',
  ARCHIVED: 'muted',
};

/** Tone of the badge that flags a product (or variant) that has run out of stock or is about to. */
export const PRODUCT_STOCK_TONE: Record<ProductStockBadgeState, StatusTone> = {
  OUT_OF_STOCK: 'danger',
  LOW_STOCK: 'warning',
};
