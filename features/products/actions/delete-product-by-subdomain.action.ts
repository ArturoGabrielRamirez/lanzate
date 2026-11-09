'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { deleteProductService } from '@/features/products/services';
import { revalidateStorefront } from '@/features/storefront/services/revalidate-storefront.service';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services/require-store-access.service';

export async function deleteProductBySubdomainAction(productId: string, subdomain: string) {
  return actionWrapper<{ deleted: boolean }>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_update_products');
    const storeId = accessContext.store.id;

    if (await isStoreOwnerPendingDeletionData(storeId, dbUser.id)) {
      throw new Error(PRODUCT_ERROR_MESSAGES.OWNER_PENDING_DELETION);
    }

    await deleteProductService(productId, storeId, dbUser.id);

    fireLog({
      userId: dbUser.id,
      storeId,
      action: ACTIVITY_ACTIONS.PRODUCT_DELETED,
      entityType: ENTITY_TYPES.PRODUCT,
      entityId: productId,
    });

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products');
    await revalidateStorefront({ subdomain });

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.DELETE, { deleted: true });
  });
}
