import { getActivityLogsAction } from '@/features/activity-log/actions/get-activity-logs.action';
import type { LoadedActivityLogPage, RawActivityLogSearchParams } from '@/features/activity-log/types';
import { parseActivityLogParams } from '@/features/activity-log/utils/params';

/**
 * Loads the page of activity the URL asks for (search, type, dates, `page`, `pageSize`, read by
 * `parseActivityLogParams`: valid page sizes only). A stale `?page=99` (the list got shorter) is
 * clamped to the last page: with entries but none on the asked page it reads again at the last
 * one, and the EFFECTIVE page is returned for the footer. With no entry at all the page stays as
 * asked and the real empty state shows. Throws when the entries cannot be read.
 */
export async function loadActivityLogPage(
  storeId: string,
  searchParams: RawActivityLogSearchParams,
): Promise<LoadedActivityLogPage> {
  const { search, entityType, dateFrom, dateTo, page, pageSize } = parseActivityLogParams(searchParams);

  const read = (pageToRead: number) =>
    getActivityLogsAction({
      storeId,
      search: search || undefined,
      entityType: entityType || undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      page: pageToRead,
      pageSize,
    });

  let effectivePage = page;
  let result = await read(effectivePage);
  if (result.hasError || !result.payload) throw new Error('activity log could not be read');

  const lastPage = Math.max(1, Math.ceil(result.payload.total / pageSize));
  if (result.payload.total > 0 && effectivePage > lastPage) {
    effectivePage = lastPage;
    result = await read(lastPage);
    if (result.hasError || !result.payload) throw new Error('activity log could not be read');
  }

  return { entries: result.payload.entries, total: result.payload.total, page: effectivePage, pageSize };
}
