'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getProductAdminVariantsService } from '@/features/products/services/get-product-admin-variants.service';
import type { AdminProductVariant } from '@/features/products/types/product-detail.types';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services/require-store-access.service';

export async function getProductAdminVariantsAction(productId: string, subdomain: string) {
  return actionWrapper<{ variants: AdminProductVariant[]; storeId: string }>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_update_products');

    const data = await getProductAdminVariantsService(productId, accessContext.store.id);

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.FETCHED, data);
  });
}
