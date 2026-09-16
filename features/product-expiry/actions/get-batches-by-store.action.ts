'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getBatchesByStoreService } from '@/features/product-expiry/services/get-batches-by-store.service';
import type { ExpiryStatus } from '@/features/product-expiry/types';

export async function getBatchesByStoreAction(
  subdomain: string,
  searchParams?: Record<string, string | string[] | undefined>,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
    }

    const status = (searchParams?.status as string) || 'ALL';
    const branchId = (searchParams?.branchId as string) || undefined;
    const categoryId = (searchParams?.categoryId as string) || undefined;
    const page = parseInt((searchParams?.page as string) || '1', 10);

    const result = await getBatchesByStoreService({
      storeId: accessContext.store.id,
      filters: {
        status: status as ExpiryStatus | 'ALL',
        branchId,
        categoryId,
        page: isNaN(page) ? 1 : page,
      },
    });

    return formatSuccess('success.productExpiry.batchesFetched', result);
  });
}
