import { getStoreOrdersAction } from '@/features/sales/actions/get-store-orders.action';
import type { LoadedOrdersPage } from '@/features/sales/types/orders-list.types';
import { parseOrderQueryParams } from '@/features/sales/utils/order-params';

/**
 * Loads the page of orders the URL asks for (search, filters, sort, `page`, `pageSize`, read by
 * `parseOrderQueryParams`). A stale `?page=99` (the list got shorter) is clamped to the last page:
 * with orders but none on the asked page it reads again at the last one, and the EFFECTIVE page is
 * returned for the footer. With no order at all the page stays as asked and the real empty state
 * shows. Throws when the orders cannot be read.
 */
export async function loadOrdersPage(
  storeId: string,
  searchParams: Record<string, string | string[] | undefined>,
): Promise<LoadedOrdersPage> {
  const filters = parseOrderQueryParams(searchParams);

  let effectivePage = filters.page ?? 1;
  let result = await getStoreOrdersAction({ storeId, ...filters, page: effectivePage });
  if (result.hasError || !result.payload) throw new Error('orders could not be read');

  const pageSize = filters.pageSize ?? result.payload.pageSize;
  const lastPage = Math.max(1, Math.ceil(result.payload.total / pageSize));
  if (result.payload.total > 0 && effectivePage > lastPage) {
    effectivePage = lastPage;
    result = await getStoreOrdersAction({ storeId, ...filters, page: lastPage });
    if (result.hasError || !result.payload) throw new Error('orders could not be read');
  }

  return {
    orders: result.payload.data,
    total: result.payload.total,
    page: effectivePage,
    pageSize,
    hasFilters: Boolean(
      filters.search ||
        filters.lifecycleStatus ||
        filters.paymentStatus ||
        filters.channel ||
        filters.dateFrom ||
        filters.dateTo,
    ),
  };
}
