import * as yup from "yup";
import { inventoryTransferSchema } from "../schemas/product.schema";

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
 * Form input type for inventory transfer
 */
export type InventoryTransferInput = yup.InferType<
  typeof inventoryTransferSchema
>;
