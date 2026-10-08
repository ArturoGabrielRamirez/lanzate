import { type inventoryTransferSchema } from "@/features/products/schemas/product.schema";

import type * as yup from "yup";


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
