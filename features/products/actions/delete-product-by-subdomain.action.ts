'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { deleteProductService } from '@/features/products/services';
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';

export async function deleteProductBySubdomainAction(productId: string, subdomain: string) {
  return actionWrapper<{ deleted: boolean }>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const store = await getOwnedStoreBySubdomainData(subdomain.toLowerCase(), dbUser.id);

    if (!store) {
      throw new Error(PRODUCT_ERROR_MESSAGES.STORE_NOT_FOUND);
    }

    await deleteProductService(productId, store.id);

    try {
      void insertActivityLog({
        userId: dbUser.id,
        storeId: store.id,
        action: ACTIVITY_ACTIONS.PRODUCT_DELETED,
        entityType: ENTITY_TYPES.PRODUCT,
        entityId: productId,
      });
    } catch (e) {
      console.error('[deleteProductBySubdomainAction] Log error:', e);
    }

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products');

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.DELETE, { deleted: true });
  });
}
