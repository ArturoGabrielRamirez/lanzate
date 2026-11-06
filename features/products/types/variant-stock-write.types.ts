/** What saving the product form does with the stock rows of one variant. */
export type VariantStockWrite =
  /** The variant does not count its stock: its rows are removed. */
  | 'clear-rows'
  /** The caller sent the stock of each branch: those rows replace the old ones. */
  | 'set-explicit'
  /** The variant has no stock yet and a number was typed: one row in the main branch (the first load). */
  | 'create-initial'
  /** The variant already has stock rows: they stay as they are (the stock moves by adjustments). */
  | 'keep'
  /** A new variant that reuses the sku of a removed one: its old rows come back. */
  | 'restore-previous';

export interface VariantStockWriteInput {
  /** `trackInventory` of the variant as the form sends it. */
  trackInventory: boolean | undefined;
  /** The input has the stock of each branch for this variant. */
  hasExplicitInventory: boolean;
  /** The number typed in the stock field of the form, if any. */
  initialStock: number | null | undefined;
  /** The variant did not exist before this save. */
  isNewVariant: boolean;
  /** Stock rows the variant has before this save (0 for a new one). */
  existingRowCount: number;
}
