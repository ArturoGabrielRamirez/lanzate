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
