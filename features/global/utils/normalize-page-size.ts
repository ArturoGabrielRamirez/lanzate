import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '@/features/global/constants/pagination.constants';

/**
 * Guards a page size that reaches a server action as a number from the client (so not through the
 * URL and `parseListPagination`). It is kept only when it is one of `PAGE_SIZE_OPTIONS` or one of
 * the sizes the caller allows explicitly; anything else (huge, zero, negative, fractional, NaN)
 * becomes `DEFAULT_PAGE_SIZE`, so it never reaches a query's `take`.
 */
export function normalizePageSize(size: number, extraAllowed: readonly number[] = []): number {
  const allowed = [...PAGE_SIZE_OPTIONS.map(Number), ...extraAllowed];
  return allowed.includes(size) ? size : DEFAULT_PAGE_SIZE;
}
