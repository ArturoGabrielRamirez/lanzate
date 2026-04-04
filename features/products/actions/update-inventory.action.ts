'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { fireLog } from '@/features/global/utils/fire-log';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { inventoryUpdateSchema, type InventoryUpdateInput } from '@/features/products/schemas';
import { updateInventoryService } from '@/features/products/services/update-inventory.service';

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
 * 3. Call updateInventoryService to persist inventory changes
 * 4. Revalidate product list path
 * 5. Return updated inventory record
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

    const result = await updateInventoryService(input, dbUser.id);

    fireLog({
      userId: dbUser.id,
      action: ACTIVITY_ACTIONS.INVENTORY_UPDATED,
      entityType: ENTITY_TYPES.VARIANT,
      entityId: input.variantId,
      metadata: { branchId: input.branchId, quantity: input.quantity },
    });

    revalidatePath('/[locale]/dashboard/[storeSlug]/products');

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.INVENTORY_UPDATED, result);
  });
}
