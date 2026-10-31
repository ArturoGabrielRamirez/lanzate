'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { VARIANT_DIFF_FIELDS } from '@/features/global/constants/activity-diff-fields.constants';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getChangedFields, toFieldsChangedDetail } from '@/features/global/utils/get-changed-fields';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getVariantDiffSnapshotData } from '@/features/products/data/get-variant-diff-snapshot.data';
import { checkVariantOwnershipData } from '@/features/products/data/product-queries.data';
import { updateVariantData } from '@/features/products/data/update-variant.data';
import type { UpdateVariantInput } from '@/features/products/types/edit-variant-form.types';
import { revalidateStorefront } from '@/features/storefront/services/revalidate-storefront.service';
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

    const before = await getVariantDiffSnapshotData(variantId);
    await updateVariantData(variantId, input);
    const changed = getChangedFields(before, input as unknown as Record<string, unknown>, VARIANT_DIFF_FIELDS);

    fireLog({
      userId: dbUser.id,
      storeId,
      action: ACTIVITY_ACTIONS.VARIANT_UPDATED,
      entityType: ENTITY_TYPES.VARIANT,
      entityId: variantId,
      detail: toFieldsChangedDetail(changed),
    });

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products/[productId]');
    await revalidateStorefront({ storeId });

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.VARIANT_UPDATED, { updated: true });
  });
}
