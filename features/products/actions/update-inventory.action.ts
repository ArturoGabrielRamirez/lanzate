'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getVariantStoreIdData } from '@/features/products/data';
import { inventoryUpdateSchema, type InventoryUpdateInput } from '@/features/products/schemas';
import { updateInventoryService } from '@/features/products/services/update-inventory.service';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

import type { VariantInventory } from '@prisma/client';

/**
 * Update Inventory Server Action
 *
 * Updates inventory quantity and low stock threshold for a product variant
 * at a specific branch location.
 *
 * Flow:
 * 1. Authenticate user via Supabase
 * 2. Validate input with inventoryUpdateSchema
 * 3. Resolve the variant's storeId and require the caller to belong to
 *    that store (owner or employee with can_manage_stock) — this used to
 *    hardcode an ownerId check in the service, which silently blocked
 *    every employee regardless of permission
 *    (docs/account-store-branch-lifecycle.md §7, hallazgo B)
 * 4. Call updateInventoryService to persist inventory changes
 * 5. Revalidate product list path
 * 6. Return updated inventory record
 *
 * @param input - Inventory update input (variantId, branchId, quantity, lowStockThreshold)
 * @returns ServerResponse with updated inventory record or error
 *
 * @example
 * ```tsx
 * const result = await updateInventoryAction({
 *   variantId: 'variant-id',
 *   branchId: 'branch-id',
 *   quantity: 50,
 *   lowStockThreshold: 5
 * });
 * if (!result.hasError) {
 *   console.log('Inventory updated:', result.payload.quantity);
 * }
 * ```
 */
export async function updateInventoryAction(input: InventoryUpdateInput) {
  return actionWrapper<VariantInventory>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    await inventoryUpdateSchema.validate(input, { abortEarly: false });

    const storeId = await getVariantStoreIdData(input.variantId);
    if (!storeId) throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_NOT_FOUND);

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_stock');

    const result = await updateInventoryService(input, storeId);

    fireLog({
      userId: dbUser.id,
      storeId,
      action: ACTIVITY_ACTIONS.INVENTORY_UPDATED,
      entityType: ENTITY_TYPES.VARIANT,
      entityId: input.variantId,
      detail: { key: 'inventorySet', params: { quantity: input.quantity } },
      metadata: { branchId: input.branchId, quantity: input.quantity },
    });

    revalidatePath('/[locale]/dashboard/[storeSlug]/products');

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.INVENTORY_UPDATED, result);
  });
}
