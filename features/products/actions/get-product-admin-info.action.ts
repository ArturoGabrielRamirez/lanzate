'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import type { AdminProductInfoData } from '@/features/products/data/get-product-admin-info.data';
import { getProductAdminInfoService } from '@/features/products/services/get-product-admin-info.service';

export async function getProductAdminInfoAction(productId: string, subdomain: string) {
  return actionWrapper<AdminProductInfoData>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const data = await getProductAdminInfoService(productId, subdomain, dbUser.id);

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.FETCHED, data);
  });
}
