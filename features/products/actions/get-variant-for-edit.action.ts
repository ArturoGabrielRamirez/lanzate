'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getVariantForEditData } from '@/features/products/data/get-variant-for-edit.data';
import { checkVariantOwnershipData } from '@/features/products/data/product-queries.data';
import type { VariantForEdit } from '@/features/products/types/edit-variant-form.types';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Get Variant For Edit Server Action
 *
 * Fetches a single variant with attribute values and per-branch inventory
 * for populating the edit variant dialog. Verifies store ownership.
 *
 * `checkVariantOwnershipData` only confirms the variant belongs to
 * `storeId` — it never looks at who's asking. Without `requireStoreAccessForAction`
 * first, any authenticated user on the platform could fetch another
 * store's variant edit data by supplying a matching variantId+storeId pair
 * (docs/account-store-branch-lifecycle.md §7, categoría D).
 */
export async function getVariantForEditAction(variantId: string, storeId: string) {
  return actionWrapper<VariantForEdit>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    await requireStoreAccessForAction(storeId, dbUser.id);

    // Verify ownership: variant → product → store
    const isOwner = await checkVariantOwnershipData(variantId, storeId);

    if (!isOwner) {
      throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    }

    const data = await getVariantForEditData(variantId);
    if (!data) {
      throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    }

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.FETCHED, data);
  });
}
