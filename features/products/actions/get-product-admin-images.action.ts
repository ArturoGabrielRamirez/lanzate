'use server';


import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getProductAdminImagesService } from '@/features/products/services/get-product-admin-images.service';

import type { ProductImage } from '@prisma/client';

export async function getProductAdminImagesAction(productId: string, subdomain: string) {
  return actionWrapper<{ images: ProductImage[]; name: string }>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const data = await getProductAdminImagesService(productId, subdomain, dbUser.id);

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.FETCHED, data);
  });
}
