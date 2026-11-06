'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { adjustInventorySchema } from '@/features/products/schemas/adjust-inventory.schema';
import { adjustInventoryService } from '@/features/products/services/adjust-inventory.service';
import type { AdjustInventoryInput, AdjustInventoryResult } from '@/features/products/types/adjust-inventory.types';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Adds or takes out units of a variant in a branch, with the number of units and not the final
 * quantity: the way stock really changes (a delivery arrives, something breaks). It leaves an
 * inventory movement with the difference and a line in the activity log with the note.
 *
 * Flow: sign-in, validate, `can_manage_stock` in the store, the service checks the branch, the
 * variant and that its stock is counted, then the adjustment.
 */
export async function adjustInventoryAction(input: AdjustInventoryInput, storeId: string) {
  return actionWrapper<AdjustInventoryResult>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    await adjustInventorySchema.validate(input, { abortEarly: false });

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_stock');

    const result = await adjustInventoryService(input, storeId, dbUser.id);

    const delta = input.delta > 0 ? `+${input.delta}` : String(input.delta);
    const note = input.note?.trim();

    fireLog({
      userId: dbUser.id,
      storeId,
      action: ACTIVITY_ACTIONS.INVENTORY_UPDATED,
      entityType: ENTITY_TYPES.VARIANT,
      entityId: input.variantId,
      detail: note
        ? { key: 'inventoryAdjustedWithNote', params: { delta, reason: input.reason, note } }
        : { key: 'inventoryAdjusted', params: { delta, reason: input.reason } },
      metadata: { branchId: input.branchId, delta: input.delta, quantity: result.quantity, reason: input.reason, note: note || null },
    });

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products/[productId]');

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.INVENTORY_UPDATED, result);
  });
}
