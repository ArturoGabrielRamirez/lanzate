/** Stock of one branch, as the edit form knows it. */
export interface StockBranchRow {
  branchId: string;
  quantity: number;
}

/** The stock rows a variant had when the edit form was opened. */
export interface VariantStockSnapshot {
  variantId: string;
  inventory: StockBranchRow[];
}

/**
 * What the edit form needs to let the stock of a variant be adjusted from inside it: the store, and
 * the stock each variant had when the form was opened. Only for editing; creating a product has no
 * stock to adjust, the first load is typed.
 */
export interface FormStockAdjust {
  storeId: string;
  variants: VariantStockSnapshot[];
}

export interface FormStockAdjustButtonProps {
  variantId: string;
  storeId: string;
  /** The stock of the variant now, branch by branch. */
  rows: StockBranchRow[];
  /** Called with the new quantity of the branch after an adjustment was saved. */
  onAdjusted: (variantId: string, adjustment: StockBranchRow) => void;
}
