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
import { updateVariantPriceData } from '@/features/products/data/update-variant-price.data';
import { updateVariantPriceSchema } from '@/features/products/schemas/update-variant-price.schema';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Changes the price of one variant from the variants table, with no form.
 *
 * Flow: sign-in, validate the price, `can_update_products` in the store, the variant belongs to
 * that store, save, and a line in the activity log with what changed.
 */
export async function updateVariantPriceAction(variantId: string, storeId: string, price: number) {
  return actionWrapper<{ updated: boolean }>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    await updateVariantPriceSchema.validate({ price }, { abortEarly: false });

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_products');

    const isOwner = await checkVariantOwnershipData(variantId, storeId);
    if (!isOwner) {
      throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    }

    const before = await getVariantDiffSnapshotData(variantId);
    await updateVariantPriceData(variantId, price);
    const changed = getChangedFields(before, { price }, VARIANT_DIFF_FIELDS);

    fireLog({
      userId: dbUser.id,
      storeId,
      action: ACTIVITY_ACTIONS.VARIANT_UPDATED,
      entityType: ENTITY_TYPES.VARIANT,
      entityId: variantId,
      detail: toFieldsChangedDetail(changed),
    });

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products/[productId]');

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.VARIANT_UPDATED, { updated: true });
  });
}
