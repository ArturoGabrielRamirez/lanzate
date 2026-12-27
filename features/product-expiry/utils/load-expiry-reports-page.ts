import { getBatchAdjustmentsByStoreAction } from '@/features/product-expiry/actions/get-batch-adjustments-by-store.action';
import type { LoadedExpiryReportsPage } from '@/features/product-expiry/types/expiry-reports-ui.types';
import { parseExpiryReportsParams } from '@/features/product-expiry/utils/parse-expiry-reports-params';

/**
 * Loads the page of reports the URL asks for, with the paging read by `parseExpiryReportsParams`.
 * A stale `?page=99` (the list got shorter) is clamped to the last page: with reports but no rows
 * on the asked page it reads again at the last one, and the EFFECTIVE page is returned for the
 * footer. With no report at all the page stays 1 and the real empty state shows.
 */
export async function loadExpiryReportsPage(
  subdomain: string,
  searchParams: Record<string, string | string[] | undefined>,
): Promise<LoadedExpiryReportsPage> {
  const { page, pageSize, query } = parseExpiryReportsParams(searchParams);
  const result = await getBatchAdjustmentsByStoreAction(subdomain, query);

  if (result.hasError || !result.payload) return { result, page, pageSize };

  const lastPage = Math.max(1, Math.ceil(result.payload.total / pageSize));
  if (result.payload.total === 0 || page <= lastPage) return { result, page, pageSize };

  const clamped = await getBatchAdjustmentsByStoreAction(subdomain, { ...query, page: String(lastPage) });
  return { result: clamped, page: lastPage, pageSize };
}
