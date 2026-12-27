import { parseAsInteger, parseAsString } from 'nuqs';

import { CASH_REGISTER_LIST_DEFAULT_SORT } from '@/features/cash-registers/constants/cash-registers-table.constants';
import { DEFAULT_PAGE_SIZE } from '@/features/global/constants/pagination.constants';

/** The URL state of the cash-registers list: the filters, the sort and the paging (the server reads the same names). */
export const CASH_REGISTER_LIST_QUERY_PARSERS = {
  search: parseAsString.withDefault(''),
  branchId: parseAsString.withDefault(''),
  status: parseAsString.withDefault(''),
  pending: parseAsString.withDefault(''),
  sort: parseAsString.withDefault(CASH_REGISTER_LIST_DEFAULT_SORT),
  page: parseAsInteger.withDefault(1),
  pageSize: parseAsInteger.withDefault(DEFAULT_PAGE_SIZE),
};
