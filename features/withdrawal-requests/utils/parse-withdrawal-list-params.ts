import { WITHDRAWAL_LIST_PAGE_SIZE, WITHDRAWAL_LIST_SCOPES } from '@/features/withdrawal-requests/constants/withdrawal-admin.constants'
import type { WithdrawalListParams, WithdrawalListScope } from '@/features/withdrawal-requests/types/withdrawal-admin.types'

const MAX_PAGE_SIZE = 100

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

function toPositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback
}

/** The list's URL (scope, page, pageSize) with safe values: anything unknown falls back to the default. */
export function parseWithdrawalListParams(searchParams: Record<string, string | string[] | undefined>): WithdrawalListParams {
  const rawScope = firstValue(searchParams.scope)
  const scope = (WITHDRAWAL_LIST_SCOPES as readonly string[]).includes(rawScope ?? '') ? (rawScope as WithdrawalListScope) : 'all'
  return {
    scope,
    page: toPositiveInt(firstValue(searchParams.page), 1),
    pageSize: Math.min(toPositiveInt(firstValue(searchParams.pageSize), WITHDRAWAL_LIST_PAGE_SIZE), MAX_PAGE_SIZE),
  }
}
