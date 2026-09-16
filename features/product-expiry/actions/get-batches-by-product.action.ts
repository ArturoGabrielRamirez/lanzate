'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getBatchesByProductService } from '@/features/product-expiry/services/get-batches-by-product.service';

export async function getBatchesByProductAction(
  subdomain: string,
  productId: string,
  variantId?: string,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
    }

    const batches = await getBatchesByProductService({
      productId,
      variantId,
      storeId: accessContext.store.id,
    });

    return formatSuccess('success.productExpiry.batchesFetched', batches);
  });
}
