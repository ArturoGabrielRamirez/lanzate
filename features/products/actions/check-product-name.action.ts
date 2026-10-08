'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { checkProductNameData } from '@/features/products/data/check-product-name.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

export async function checkProductNameAction(storeId: string, name: string) {
  return actionWrapper<{ count: number }>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);
    await requireStoreAccessForAction(storeId, dbUser.id);
    const count = await checkProductNameData(storeId, name);
    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.FETCHED, { count });
  });
}
