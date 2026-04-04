"use server";

import { revalidatePath } from "next/cache";

import { requireAuth } from "@/features/auth/utils";
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from "@/features/global/utils";
import { actionWrapper } from "@/features/global/utils/action-wrapper";
import { formatSuccess } from "@/features/global/utils/format-response";
import { fireLog } from "@/features/global/utils/fire-log";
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
    const { dbUser } = await requireAuth(
      PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED
    );

    // 2. Validate input schema
    await inventoryTransferSchema.validate(input, { abortEarly: false });

    // 3. Execute transfer via service layer
    const result = await transferInventoryService(input, dbUser.id);

    fireLog({
      userId: dbUser.id,
      action: ACTIVITY_ACTIONS.INVENTORY_UPDATED,
      entityType: ENTITY_TYPES.VARIANT,
      entityId: input.variantId,
      metadata: { sourceBranchId: input.sourceBranchId, destinationBranchId: input.destinationBranchId, quantity: input.quantity },
    });

    // 4. Revalidate affected pages
    revalidatePath("/[locale]/(private)/stores/[subdomain]/products/inventory", "page");
    revalidatePath("/[locale]/(private)/stores/[subdomain]/operations/branches", "page");

    // 5. Return success response
    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.INVENTORY_TRANSFERRED, result);
  });
}
