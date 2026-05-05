'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getProductSalesStatsService } from '@/features/products/services/get-product-sales-stats.service';
import type { ProductSalesStats } from '@/features/products/types/product-sales.types';

export async function getProductSalesStatsAction(productId: string, subdomain: string) {
  return actionWrapper<ProductSalesStats>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const stats = await getProductSalesStatsService(productId, subdomain, dbUser.id);

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.FETCHED, stats);
  });
}
