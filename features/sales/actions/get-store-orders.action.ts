'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getStoreOrdersPaginatedData } from '@/features/sales/data/get-store-orders-paginated.data';
import type { GetOrdersFilters, PaginatedOrders } from '@/features/sales/types/order-listing.types';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

export async function getStoreOrdersAction(filters: GetOrdersFilters) {
  return actionWrapper<PaginatedOrders>(async () => {
    const { dbUser } = await requireAuth();
    await requireStoreAccessForAction(filters.storeId, dbUser.id);
    const result = await getStoreOrdersPaginatedData(filters);
    return formatSuccess('orders.fetched', result);
  });
}
