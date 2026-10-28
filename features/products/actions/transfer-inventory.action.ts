"use server";

import { revalidatePath } from "next/cache";

import { requireAuth } from "@/features/auth/utils";
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from "@/features/global/utils";
import { actionWrapper } from "@/features/global/utils/action-wrapper";
import { formatSuccess } from "@/features/global/utils/format-response";
import {
  PRODUCT_ERROR_MESSAGES,
  PRODUCT_SUCCESS_MESSAGES,
} from "@/features/products/constants/messages";
import { getVariantStoreIdData } from "@/features/products/data";
import { inventoryTransferSchema } from "@/features/products/schemas/product.schema";
import { transferInventoryService } from "@/features/products/services/transfer-inventory.service";
import type { InventoryTransferActionInput } from "@/features/products/types/inventory-transfer.types";
import { requireStoreAccessForAction } from "@/features/stores/services/require-store-access.service";

/**
 * Server action to transfer inventory between branches.
 *
 * This action:
 * 1. Authenticates the user
 * 2. Validates the input against the schema
 * 3. Resolves the variant's storeId and requires the caller to belong to
 *    that store (owner or employee with can_manage_stock) — this used to
 *    hardcode an ownerId check in the service, which silently blocked
 *    every employee regardless of permission
 *    (docs/account-store-branch-lifecycle.md §7, hallazgo B)
 * 4. Delegates to the service layer for business logic
 * 5. Revalidates affected pages
 * 6. Returns a formatted success response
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

    const storeId = await getVariantStoreIdData(input.variantId);
    if (!storeId) throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_NOT_FOUND);

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_stock');

    // 3. Execute transfer via service layer
    const result = await transferInventoryService(input, storeId, dbUser.id);

    fireLog({
      userId: dbUser.id,
      storeId,
      action: ACTIVITY_ACTIONS.INVENTORY_UPDATED,
      entityType: ENTITY_TYPES.VARIANT,
      entityId: input.variantId,
      detail: { key: 'inventoryTransferred', params: { quantity: input.quantity } },
      metadata: { sourceBranchId: input.sourceBranchId, destinationBranchId: input.destinationBranchId, quantity: input.quantity },
    });

    // 4. Revalidate affected pages
    revalidatePath("/[locale]/(private)/stores/[subdomain]/products", "page");
    revalidatePath("/[locale]/(private)/stores/[subdomain]/operations/branches", "page");

    // 5. Return success response
    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.INVENTORY_TRANSFERRED, result);
  });
}
