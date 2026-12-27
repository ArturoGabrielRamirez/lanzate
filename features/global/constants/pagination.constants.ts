/**
 * Pagination constants
 */

/** Page sizes every list's footer offers (`ListPagination`). */
export const PAGE_SIZE_OPTIONS = ["10", "25", "50", "100"] as const;

/** Page size every list starts with. It is one of `PAGE_SIZE_OPTIONS`. */
export const DEFAULT_PAGE_SIZE = 10;
