'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { deleteProductService } from '@/features/products/services';
import { getStoreAccessContextData } from '@/features/stores/data';

export async function deleteProductBySubdomainAction(productId: string, subdomain: string) {
  return actionWrapper<{ deleted: boolean }>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), dbUser.id);

    if (!accessContext) {
      throw new Error(PRODUCT_ERROR_MESSAGES.STORE_NOT_FOUND);
    }

    if (!accessContext.isOwner && !accessContext.permissions?.can_update_products) {
      throw new Error(PRODUCT_ERROR_MESSAGES.DELETE_PERMISSION_DENIED);
    }

    await deleteProductService(productId, accessContext.store.id);

    fireLog({
      userId: dbUser.id,
      storeId: accessContext.store.id,
      action: ACTIVITY_ACTIONS.PRODUCT_DELETED,
      entityType: ENTITY_TYPES.PRODUCT,
      entityId: productId,
    });

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products');

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.DELETE, { deleted: true });
  });
}
