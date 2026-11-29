export interface ListPaginationProps {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  isLoading?: boolean;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: string) => void;
  isPending?: boolean;
}

export type PaginationState = {
  /** Current page number */
  page: number;
  /** Number of items per page */
  pageSize: number;
};

/** `page` and `pageSize` read from a list page's URL. */
export type ParsedListPagination = {
  page: number;
  pageSize: number;
};

/** One page of a list that was sliced on the server. */
export type PaginatedResult<T> = {
  items: T[];
  total: number;
  /** Effective page (clamped to the last one). */
  page: number;
};
