import type { AdminProductVariant } from '@/features/products/types/product-detail.types';

import type { ReactNode } from 'react';


export interface VariantStockAdjustProps {
  variant: Pick<AdminProductVariant, 'id' | 'sku' | 'isStockTracked' | 'tracksExpiry' | 'inventory'>;
  storeId: string;
  subdomain: string;
  /** Product of the variant: the batches link opens the batches tab of its detail page. */
  productId: string;
  /** The user can manage stock: only then is the pencil drawn. */
  canManageStock: boolean;
  /** The stock as the table shows it; the pencil goes next to it. */
  children: ReactNode;
}

export interface StockAdjustFormProps {
  variant: { id: string; inventory: Pick<AdminProductVariant['inventory'][number], 'branchId' | 'quantity'>[] };
  storeId: string;
  /** Called with the new quantity of the branch once the adjustment was saved. */
  onAdjusted?: (adjustment: { branchId: string; quantity: number }) => void;
  /** Called when the form is done, adjusted or cancelled. */
  onDone: () => void;
}

export type StockAdjustMode = 'add' | 'subtract';

/** A branch of the store as the stock adjustment form offers it. */
export interface StockAdjustBranchOption {
  id: string;
  name: string;
  isMain: boolean;
}
