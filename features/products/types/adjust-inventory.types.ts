import type { STOCK_ADJUSTMENT_REASONS } from "@/features/products/constants/product-inventory-adjust.constants";

/** Why a manual stock adjustment happened (STOCK_ADJUSTMENT_REASONS). */
export type StockAdjustmentReason = (typeof STOCK_ADJUSTMENT_REASONS)[number];

export interface AdjustInventoryInput {
  variantId: string;
  branchId: string;
  /** Units to add (positive) or take out (negative). Never zero. */
  delta: number;
  /** Why the stock changed — required, shown in the activity log. */
  reason: StockAdjustmentReason;
  /** Free-text detail, shown alongside the reason. */
  note?: string;
}

/** What the data function needs to write the adjustment: the input plus who makes it (null for Navi, the AI assistant). */
export interface AdjustInventoryDataInput extends AdjustInventoryInput {
  userId: string | null;
}

export interface AdjustInventoryResult {
  /** Stock of the variant in that branch after the adjustment. */
  quantity: number;
}

/** What the adjustment needs to know about the variant and the branch before it touches the stock. */
export interface InventoryAdjustContext {
  branch: { storeId: string } | null;
  variant: {
    trackInventory: boolean;
    /** Set once the variant is archived ("Eliminar variante" with sales): its stock can't change. */
    deletedAt: Date | null;
    product: { trackInventory: boolean; tracksExpiry: boolean; storeId: string };
  } | null;
}
