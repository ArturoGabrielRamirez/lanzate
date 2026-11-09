'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { deleteVariantService } from '@/features/products/services/delete-variant.service';
import { revalidateStorefront } from '@/features/storefront/services/revalidate-storefront.service';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services/require-store-access.service';

export async function deleteVariantAction(variantId: string, subdomain: string) {
  return actionWrapper<{ deleted?: boolean; convertedToSimple?: boolean }>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_update_products');

    if (await isStoreOwnerPendingDeletionData(accessContext.store.id, dbUser.id)) {
      throw new Error(PRODUCT_ERROR_MESSAGES.OWNER_PENDING_DELETION);
    }

    const result = await deleteVariantService(variantId, accessContext.store.id, dbUser.id);

    fireLog({
      userId: dbUser.id,
      storeId: accessContext.store.id,
      action: ACTIVITY_ACTIONS.VARIANT_DELETED,
      entityType: ENTITY_TYPES.VARIANT,
      entityId: variantId,
    });

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products/[productId]');
    await revalidateStorefront({ subdomain });

    if (result.convertedToSimple) {
      return formatSuccess(PRODUCT_SUCCESS_MESSAGES.CONVERTED_TO_SIMPLE, { convertedToSimple: true });
    }

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.VARIANT_DELETED, { deleted: true });
  });
}
