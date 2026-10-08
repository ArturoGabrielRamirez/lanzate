'use server';

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getStoreOrdersPaginatedData } from '@/features/sales/data/get-store-orders-paginated.data';
import type { GetOrdersFilters, PaginatedOrders } from '@/features/sales/types/order-listing.types';

export async function getStoreOrdersAction(filters: GetOrdersFilters) {
  return actionWrapper<PaginatedOrders>(async () => {
    const result = await getStoreOrdersPaginatedData(filters);
    return formatSuccess('orders.fetched', result);
  });
}
