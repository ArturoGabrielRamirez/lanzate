'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getProductSalesStatsService } from '@/features/products/services/get-product-sales-stats.service';
import type { ProductSalesStats } from '@/features/products/types/product-sales.types';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services/require-store-access.service';

export async function getProductSalesStatsAction(productId: string, subdomain: string) {
  return actionWrapper<ProductSalesStats>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_view_reports');

    const stats = await getProductSalesStatsService(productId, accessContext.store.id);

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.FETCHED, stats);
  });
}
