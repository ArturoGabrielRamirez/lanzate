'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getVariantAdminDetailService } from '@/features/products/services/get-variant-admin-detail.service';
import type { AdminVariantDetail } from '@/features/products/types/product-detail.types';

export async function getVariantAdminDetailAction(variantId: string, subdomain: string) {
  return actionWrapper<AdminVariantDetail>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const data = await getVariantAdminDetailService(variantId, subdomain, dbUser.id);

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.FETCHED, data);
  });
}
