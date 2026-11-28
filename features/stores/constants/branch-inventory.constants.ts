/**
 * Up to this many products the "Stock" section of the branch details card lists them (like the stock
 * table of a variant); with more it summarizes the state of the branch instead of naming them one by one.
 */
export const BRANCH_INVENTORY_TABLE_MAX_PRODUCTS = 5;

/** Badge of each stock state in the "Stock" table (the same colors as the stock table of a variant). */
export const BRANCH_INVENTORY_BADGE_VARIANT = {
  IN_STOCK: 'muted',
  LOW_STOCK: 'warning',
  OUT_OF_STOCK: 'destructive',
} as const;
