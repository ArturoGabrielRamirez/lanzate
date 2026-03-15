"use server";

import { revalidatePath } from "next/cache";

import { requireAuth } from "@/features/auth/utils";
import { actionWrapper } from "@/features/global/utils/action-wrapper";
import { formatSuccess } from "@/features/global/utils/format-response";
import {
  PRODUCT_ERROR_MESSAGES,
  PRODUCT_SUCCESS_MESSAGES,
} from "@/features/products/constants/messages";
import { inventoryTransferSchema } from "@/features/products/schemas/product.schema";
import { transferInventoryService } from "@/features/products/services/transfer-inventory.service";
import type { InventoryTransferActionInput } from "@/features/products/types/inventory-transfer.types";

/**
 * Server action to transfer inventory between branches.
 *
 * This action:
 * 1. Authenticates the user
 * 2. Validates the input against the schema
 * 3. Delegates to the service layer for business logic
 * 4. Revalidates affected pages
 * 5. Returns a formatted success response
 *
 * @param input - Transfer parameters including variantId, sourceBranchId, destinationBranchId, and quantity
 * @returns ServerResponse with success message and transfer result
 */
export async function transferInventoryAction(input: InventoryTransferActionInput) {
  return actionWrapper(async () => {
    // 1. Authenticate user
    const { authUser } = await requireAuth(
      PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED
    );

    // 2. Validate input schema
    await inventoryTransferSchema.validate(input, { abortEarly: false });

    // 3. Execute transfer via service layer
    const result = await transferInventoryService(input, authUser.id);

    // 4. Revalidate affected pages
    revalidatePath("/[locale]/(private)/stores/[subdomain]/products/inventory", "page");
    revalidatePath("/[locale]/(private)/stores/[subdomain]/operations/branches", "page");

    // 5. Return success response
    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.INVENTORY_TRANSFERRED, result);
  });
}
