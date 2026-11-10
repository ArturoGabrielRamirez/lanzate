import type { AdminProductVariant } from '@/features/products/types/product-detail.types';
import type { StockPencilAlign } from '@/features/products/types/stock-pencil-layout.types';

import type { ReactNode } from 'react';


export interface VariantStockAdjustProps {
  variant: Pick<AdminProductVariant, 'id' | 'sku' | 'isStockTracked' | 'tracksExpiry' | 'inventory'>;
  storeId: string;
  subdomain: string;
  /** Product of the variant: the batches link opens the batches tab of its detail page. */
  productId: string;
  /** The user can manage stock: only then is the pencil drawn. */
  canManageStock: boolean;
  /**
   * Where the stock is shown for good (the product detail): when it cannot be adjusted from here, a
   * grey pencil says why instead of drawing nothing. Off in the product list.
   */
  explainLocked?: boolean;
  /** The user can edit products: only then does the grey pencil of an unlimited stock lead to the form. */
  canEdit?: boolean;
  /** Step of the product form where an unlimited stock starts being counted (see PRODUCT_FORM_STEPS). */
  unlimitedSection?: number;
  /** Where the pencil goes: next to the value (default), or at the right edge of a centered table cell. */
  pencilAlign?: StockPencilAlign;
  /** The branch the adjust form opens on (the row of a branch in the stock-by-branch section). */
  initialBranchId?: string;
  /** The stock as the table shows it; the pencil goes next to it. */
  children?: ReactNode;
}

export interface StockAdjustFormProps {
  variant: { id: string; inventory: Pick<AdminProductVariant['inventory'][number], 'branchId' | 'quantity'>[] };
  storeId: string;
  /** The branch to start on; without it the main branch. */
  initialBranchId?: string;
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
