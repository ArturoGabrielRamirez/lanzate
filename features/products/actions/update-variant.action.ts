'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { checkVariantOwnershipData } from '@/features/products/data/product-queries.data';
import { updateVariantData } from '@/features/products/data/update-variant.data';
import type { UpdateVariantInput } from '@/features/products/types/edit-variant-form.types';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Update Variant Server Action
 *
 * Performs a targeted update on a single product variant (pricing, SKU,
 * barcode, and per-branch inventory). Does not touch attribute values.
 * Verifies store ownership before updating.
 */
export async function updateVariantAction(
  variantId: string,
  storeId: string,
  input: UpdateVariantInput
) {
  return actionWrapper<{ updated: boolean }>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_products');

    // Verify ownership: variant → product → store
    const isOwner = await checkVariantOwnershipData(variantId, storeId);

    if (!isOwner) {
      throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    }

    await updateVariantData(variantId, input);

    fireLog({
      userId: dbUser.id,
      storeId,
      action: ACTIVITY_ACTIONS.VARIANT_UPDATED,
      entityType: ENTITY_TYPES.VARIANT,
      entityId: variantId,
    });

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products/[productId]');

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.VARIANT_UPDATED, { updated: true });
  });
}
