import {
  CASH_REGISTER_LIST_DEFAULT_SORT,
  CASH_REGISTER_LIST_PENDING_ONLY,
  CASH_REGISTER_LIST_SORTS,
  CASH_REGISTER_STATUS_ORDER,
} from '@/features/cash-registers/constants/cash-registers-table.constants';
import type { CashRegisterListQuery } from '@/features/cash-registers/types/cash-registers.types';
import { parseListPagination } from '@/features/global/utils/parse-list-pagination';

function firstValue(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/**
 * Reads the cash-registers list's filters, sort and paging from the page's search params.
 * An unknown `status`, `pending` or `sort` falls back to "all" / the default order, and
 * `page` / `pageSize` follow `parseListPagination`.
 */
export function parseCashRegisterListParams(searchParams: Record<string, string | string[] | undefined>): CashRegisterListQuery {
  const status = firstValue(searchParams.status);
  const pending = firstValue(searchParams.pending);
  const sort = firstValue(searchParams.sort);

  return {
    search: firstValue(searchParams.search),
    branchId: firstValue(searchParams.branchId),
    status: (CASH_REGISTER_STATUS_ORDER as readonly string[]).includes(status) ? status : '',
    pending: pending === CASH_REGISTER_LIST_PENDING_ONLY ? pending : '',
    sort: (Object.values(CASH_REGISTER_LIST_SORTS) as string[]).includes(sort) ? sort : CASH_REGISTER_LIST_DEFAULT_SORT,
    ...parseListPagination(searchParams),
  };
}
