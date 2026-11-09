'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants';
import {
  getDeleteSaleEventNamesData,
  type DeleteSaleEventNoticeTarget,
} from '@/features/products/data/get-delete-sale-event-names.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Campaigns the delete dialog warns about before deleting a variant or a
 * product (getDeleteSaleEventNamesData). Same permission as the delete itself.
 */
export async function getDeleteSaleEventNamesAction(storeId: string, target: DeleteSaleEventNoticeTarget) {
  return actionWrapper<string[]>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_products');

    const names = await getDeleteSaleEventNamesData(storeId, target);
    return formatSuccess('', names);
  });
}
