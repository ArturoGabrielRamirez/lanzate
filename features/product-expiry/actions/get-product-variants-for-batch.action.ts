'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getProductVariantsForBatchData } from '@/features/product-expiry/data/get-product-variants-for-batch.data';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

export async function getProductVariantsForBatchAction(productId: string, subdomain: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
    }

    const variants = await getProductVariantsForBatchData(productId, accessContext.store.id);

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.VARIANTS_FETCHED, variants);
  });
}
