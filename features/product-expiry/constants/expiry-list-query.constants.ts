import { parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

import { DEFAULT_PAGE_SIZE } from '@/features/global/constants/pagination.constants';
import {
  EXPIRY_LIST_SEARCH_PARAM,
  EXPIRY_LIST_VIEWS,
  EXPIRY_TRACKED_DEFAULT_SORT,
  EXPIRY_TRACKED_SORTS,
} from '@/features/product-expiry/constants/defaults';

/**
 * The URL state of the products/expiry list: the view, the search (`?q=`), the tracked-list
 * filters and sort, and the paging. The server reads the same names (`parseExpiryListParams`).
 */
export const EXPIRY_LIST_QUERY_PARSERS = {
  view: parseAsStringLiteral(Object.values(EXPIRY_LIST_VIEWS)).withDefault(EXPIRY_LIST_VIEWS.TRACKED),
  search: parseAsString.withDefault(''),
  status: parseAsString.withDefault(''),
  branch: parseAsString.withDefault(''),
  sort: parseAsStringLiteral(EXPIRY_TRACKED_SORTS).withDefault(EXPIRY_TRACKED_DEFAULT_SORT),
  page: parseAsInteger.withDefault(1),
  pageSize: parseAsInteger.withDefault(DEFAULT_PAGE_SIZE),
};

/** The search lives in `?q=` (shared by both lists). */
export const EXPIRY_LIST_URL_KEYS = { search: EXPIRY_LIST_SEARCH_PARAM };
