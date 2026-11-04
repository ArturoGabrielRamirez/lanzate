/**
 * Inventory-related type definitions
 */

/**
 * Input for the data layer transfer inventory transaction.
 * Includes the variantId which is not part of the form schema.
 *
 * createdByUserId is who actually performed the transfer (resolved from
 * requireAuth in the action) — null is allowed only so this type can mirror
 * the same optional-actor convention already used by
 * deduct-order-stock.data.ts, not because transfers are ever
 * triggered without an authenticated caller in practice.
 */
export interface TransferInventoryDataInput {
  variantId: string;
  sourceBranchId: string;
  destinationBranchId: string;
  quantity: number;
  createdByUserId: string | null;
}

/**
 * Input for the batch-aware transfer transaction, used when the variant's
 * product has `tracksExpiry: true`. productId/storeId are needed to create
 * ProductBatch rows at the destination branch (docs/branch-delete.md #96).
 */
export interface TransferInventoryWithBatchesDataInput extends TransferInventoryDataInput {
  productId: string;
  storeId: string;
}

/**
 * Variant with inventory data for display.
 * Used in inventory list components.
 * This type is intentionally loose to match Prisma query results.
 */
export interface VariantWithInventory {
  id: string;
  name: string | null;
  sku: string | null;
  price: number | null;
  productId: string;
  product: {
    id: string;
    name: string;
    slug: string;
    images: Array<{
      id: string;
      url: string;
      altText: string | null;
      isPrimary: boolean;
    }>;
  };
  inventory: Array<{
    id: string;
    variantId: string;
    branchId: string;
    quantity: number;
    lowStockThreshold: number;
    branch: {
      id: string;
      name: string;
      isMain: boolean;
    };
  }>;
  // Allow additional Prisma fields (typed as unknown; narrow/cast when needed)
  [key: string]: unknown;
}

/**
 * Branch info for inventory display.
 */
export interface BranchInfo {
  id: string;
  name: string;
  isMain: boolean;
}

/**
 * Props for the InventoryListContainer component.
 */
export interface InventoryListContainerProps {
  variants: VariantWithInventory[];
  branches: BranchInfo[];
  storeId: string;
}

/**
 * One active branch's stock of a variant, as "Ajustar stock" shows it.
 * `quantity` is null when the branch has no stock row for the variant yet.
 */
export interface VariantBranchStock {
  branchId: string;
  branchName: string;
  isMain: boolean;
  quantity: number | null;
  /** Units held by active storefront reservations — the floor for the new stock. */
  reserved: number;
}

/** What "Ajustar stock" needs to render: the variant's state plus every active branch. */
export interface VariantStockOverview {
  variantId: string;
  /** Stock comes from lotes only — the dialog can't adjust it. */
  tracksExpiry: boolean;
  /** False when the product or the variant is "Stock ilimitado". */
  trackInventory: boolean;
  branches: VariantBranchStock[];
}
