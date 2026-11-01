export interface AdjustInventoryInput {
  variantId: string;
  branchId: string;
  /** Units to add (positive) or take out (negative). Never zero. */
  delta: number;
  /** Why the stock changed (optional, shown in the activity log). */
  reason?: string;
}

/** What the data function needs to write the adjustment: the input plus who makes it. */
export interface AdjustInventoryDataInput extends AdjustInventoryInput {
  userId: string;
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
    product: { trackInventory: boolean; tracksExpiry: boolean; storeId: string };
  } | null;
}
