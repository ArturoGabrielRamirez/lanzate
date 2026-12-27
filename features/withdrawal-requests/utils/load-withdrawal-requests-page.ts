import { listWithdrawalRequestsData } from '@/features/withdrawal-requests/data/list-withdrawal-requests.data'
import type { LoadedWithdrawalRequestsPage } from '@/features/withdrawal-requests/types/withdrawal-requests-list.types'
import { parseWithdrawalListParams } from '@/features/withdrawal-requests/utils/parse-withdrawal-list-params'

/**
 * Loads the page of withdrawal requests the URL asks for (scope, `page`, `pageSize`, read by
 * `parseWithdrawalListParams`). A stale `?page=99` (the list got shorter) is clamped to the last
 * page: with requests but none on the asked page it reads again at the last one, and the
 * EFFECTIVE page is returned for the footer. With no request at all the page stays as asked and
 * the real empty state shows.
 */
export async function loadWithdrawalRequestsPage(
  storeId: string,
  searchParams: Record<string, string | string[] | undefined>,
): Promise<LoadedWithdrawalRequestsPage> {
  const { scope, page, pageSize } = parseWithdrawalListParams(searchParams)

  let effectivePage = page
  let result = await listWithdrawalRequestsData(storeId, { scope, page, pageSize })

  const lastPage = Math.max(1, Math.ceil(result.total / pageSize))
  if (result.total > 0 && page > lastPage) {
    effectivePage = lastPage
    result = await listWithdrawalRequestsData(storeId, { scope, page: lastPage, pageSize })
  }

  return { requests: result.data, total: result.total, page: effectivePage, pageSize, scope }
}
