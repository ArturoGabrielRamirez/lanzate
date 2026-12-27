import { parseListPagination } from '@/features/global/utils/parse-list-pagination'
import { WITHDRAWAL_LIST_PAGE_SIZE, WITHDRAWAL_LIST_SCOPES } from '@/features/withdrawal-requests/constants/withdrawal-admin.constants'
import type { WithdrawalListParams, WithdrawalListScope } from '@/features/withdrawal-requests/types/withdrawal-admin.types'

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

/**
 * The list's URL (scope, page, pageSize) with safe values: anything unknown falls back to the
 * default. The paging goes through `parseListPagination`: a page size that is not one of the
 * footer's options falls back to the default 10, and an invalid page to 1.
 */
export function parseWithdrawalListParams(searchParams: Record<string, string | string[] | undefined>): WithdrawalListParams {
  const rawScope = firstValue(searchParams.scope)
  const scope = (WITHDRAWAL_LIST_SCOPES as readonly string[]).includes(rawScope ?? '') ? (rawScope as WithdrawalListScope) : 'all'
  return { scope, ...parseListPagination(searchParams, WITHDRAWAL_LIST_PAGE_SIZE) }
}
