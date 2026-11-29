import { getSaleEventsData } from '@/features/sale-events/data/get-sale-events.data';
import type { SaleEventWithProducts } from '@/features/sale-events/types';
import type { LoadedSaleEventsPage } from '@/features/sale-events/types/sale-events-list.types';
import { parseSaleEventListParams } from '@/features/sale-events/utils/parse-sale-event-list-params';

/**
 * Loads the page of campaigns the URL asks for (search, status, sort, `page`, `pageSize`, read by
 * `parseSaleEventListParams`). A stale `?page=99` (the list got shorter) is clamped to the last
 * page: with campaigns but no rows on the asked page it reads again at the last one, and the
 * EFFECTIVE page is returned for the footer. With no campaign at all the page stays as asked and
 * the real empty state shows.
 */
export async function loadSaleEventsPage(
  storeId: string,
  searchParams: Record<string, string | string[] | undefined>,
): Promise<LoadedSaleEventsPage> {
  const { search, status, sort, page, pageSize } = parseSaleEventListParams(searchParams);
  const filters = { search, status, sort, pageSize };

  let effectivePage = page;
  let result = await getSaleEventsData(storeId, { ...filters, page });

  const lastPage = Math.max(1, Math.ceil(result.total / pageSize));
  if (result.total > 0 && page > lastPage) {
    effectivePage = lastPage;
    result = await getSaleEventsData(storeId, { ...filters, page: lastPage });
  }

  return {
    events: result.events.map((event) => ({ ...event, value: event.value.toNumber() })) as unknown as SaleEventWithProducts[],
    expiredEventIds: result.expiredEventIds,
    total: result.total,
    page: effectivePage,
    pageSize,
    search,
    status,
  };
}
