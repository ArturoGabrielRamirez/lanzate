'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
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

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products');

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.DELETE, { deleted: true });
  });
}
