import * as yup from "yup";

import { inventoryTransferSchema } from "@/features/products/schemas/product.schema";

/**
 * Props for the Transfer Inventory Dialog component
 */
export interface TransferInventoryDialogProps {
  /** Optional custom trigger button */
  trigger?: React.ReactNode;
  /** Which product variant to transfer */
  variantId: string;
  /** Store context for fetching branches */
  storeId: string;
  /** Callback after successful transfer */
  onTransferComplete?: () => void;
}

/**
 * Form input type for inventory transfer (without variantId)
 */
export type InventoryTransferInput = yup.InferType<
  typeof inventoryTransferSchema
>;

/**
 * Action input type for inventory transfer (includes variantId)
 * This extends the form input with the variantId that comes from context
 */
export interface InventoryTransferActionInput extends InventoryTransferInput {
  variantId: string;
}
